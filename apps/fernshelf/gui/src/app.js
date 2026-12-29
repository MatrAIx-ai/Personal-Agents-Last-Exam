import {mount,el,human} from '/shared/client.js';
// Fernshelf web page: the account holder's photo library. The shared Host supplies only the
// session and the Agent MCP connection; every record shown here is the answer of a fernshelf.*
// read on that connection, and every change is a fernshelf.* write with the version observed.
const T={
 account:'fernshelf.account.get',storage:'fernshelf.storage.summary',search:'fernshelf.items.search',get:'fernshelf.items.get',
 read:'fernshelf.items.read',albums:'fernshelf.albums.list',album:'fernshelf.albums.get',exposure:'fernshelf.exposure.get',
 removals:'fernshelf.removals.list',notifications:'fernshelf.notifications.list',
 update:'fernshelf.items.update',trash:'fernshelf.items.trash',restore:'fernshelf.items.restore',purge:'fernshelf.items.purge',
 create:'fernshelf.albums.create',edit:'fernshelf.albums.update',remove:'fernshelf.albums.delete',
 invite:'fernshelf.albums.members.invite',member:'fernshelf.albums.members.update',save:'fernshelf.albums.save_item',
 link:'fernshelf.links.create',revoke:'fernshelf.links.revoke',respond:'fernshelf.removals.respond'
};
const PAGE=200;
let ui,A={},picking=false;
const chosen=new Set();

// ---------- presentation helpers (text only; App strings never become markup) ----------
const zone=()=>A.account?.time_zone||undefined;
const fmt=(v,o)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('en-US',{timeZone:zone(),...o}).format(new Date(v)):'—';
const day=v=>fmt(v,{month:'short',day:'numeric',year:'numeric'});
const when=v=>fmt(v,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const month=v=>fmt(v,{month:'long',year:'numeric'});
const size=n=>n==null?'—':n>=1e9?(n/1e9).toFixed(2)+' GB':n>=1e6?(n/1e6).toFixed(1)+' MB':n>=1e3?Math.round(n/1e3)+' KB':n+' bytes';
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const labelName=id=>A.labels?.find(l=>l.id===id)?.name||human(String(id).replace(/^pl-/,''));
const personName=id=>id===A.account?.owner_person_id?A.account.display_name+' (you)':A.people?.find(p=>p.person_id===id)?.display_name||human(id);
const placeOf=i=>typeof i.place==='string'?i.place:i.place?.label||null;
const titleOf=i=>i.caption||(i.kind==='video'?'Video':'Photo')+' · '+day(i.taken_at);
const seconds=v=>fmt(v,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
// What the page says when a write or read is refused. The App's own messages are written for the
// Agent (they name IDs and arguments), so the page shows its own sentence for each error code.
const SAY={
 not_found:'That item, album or request no longer exists. Refresh to see the library as it is now.',
 not_yours:'That photo was added by another member; only they can change or remove it.',
 in_trash:'That item is in the trash. Restore it first.',
 gone:'That item has been deleted for good.',
 no_file:'There is no image file for this item.',
 not_backed_up:'That item is still waiting to back up from your phone, so it cannot go into an album yet.',
 already_in_album:'That item is already in this album.',
 not_in_album:'That item is no longer in this album.',
 not_stacked:'That item is not part of a stack.',
 already_invited:'That person is already invited to this album or a member of it.',
 not_member:'That person is no longer a member of this album.',
 not_shared:'That photo is no longer shared in this album.',
 over_quota:'There is not enough storage left. Delete items for good to free space, then try again.',
 confirm_required:'This needs your confirmation first.',
 limit_exceeded:'Choose at most 50 items at a time.',
 invalid_window:'Choose a time in the future.',
 invalid_state:'This has already changed (for example it was already answered, moved to the trash or ended). Refresh to see it as it is now.',
 invalid_arguments:'That change could not be made as entered. Check the fields and try again.',
 stale_version:'The library kept changing while this was being saved, so nothing was saved. Try again.',
 idempotency_conflict:'This change was already sent with different details. Try again.',
 permission_denied:'This action is not available in this session.',
 not_available:'This is not available in this session.'
};
// A refusal whose own message is already plain (no IDs, no raw timestamps) keeps it: it says which field is wrong.
const plain=m=>typeof m==='string'&&!/\b(?:it|al|ln|rr|ct|pl|st|vw|ntf|person|img)-[\w-]+|\d{4}-\d\d-\d\dT|confirm: true|patch|_ids?\b/.test(m);
const say=e=>(['invalid_arguments','invalid_window'].includes(e?.code)&&plain(e.message)?e.message:SAY[e?.code])||(/locked/i.test(e?.message||'')?'The library is busy for a moment. Try again.':/fetch|network/i.test(e?.message||'')?'The connection was interrupted. Try again; nothing is done twice.':e?.message||'Something went wrong.');
// A refusal outside a dialog is shown as an error banner under the search bar (the status line).
const fail=e=>ui.error(Error(e?.say||say(e)));
// The shared schema forms show a refusal's message as it came; this page replaces it with its own
// sentence as soon as the form marks the error with its code.
new MutationObserver(list=>{for(const m of list){const t=m.target;if(t.classList?.contains('form-error')&&t.dataset.code&&!t.closest('.fs-dialog'))t.textContent=say({code:t.dataset.code,message:t.textContent});}})
 .observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-code']});
const SOURCES={camera:['Camera','Camera'],screenshot:['Screenshot','Screenshots'],download:['Download','Downloads'],saved_from_share:['Saved from a shared album','Saved from shared albums']};
const STATES={pending:'Pending',honored:'Honoured',declined:'Declined',withdrawn:'Withdrawn',active:'Active',expired:'Expired',revoked:'Revoked',
 invited:'Invited',joined:'Joined',left:'Left',removed:'Removed',trashed:'In the trash',purged:'Deleted for good',viewer:'Viewer',contributor:'Contributor'};
const stateName=k=>STATES[k]||human(k);
const HISTORY={added:'Backed up from the phone',added_waiting:'Arrived; waiting to back up',backed_up:'Backed up',
 updated:'Edited',trashed:'Moved to the trash',restored:'Restored from the trash',purged:'Deleted for good',removal_honored:'Taken down after a removal request',
 saved_from_share:'Saved from a shared album'};
const FIELDS={caption:'caption',favorite:'favourite',archived:'archive',taken_at:'capture time',people:'people',cover:'stack cover',albums_cleared:'albums'};
const historyLine=h=>(HISTORY[h.action]||human(h.action))+(h.action==='updated'&&h.changes?' ('+Object.keys(h.changes).map(k=>FIELDS[k]||human(k)).join(', ')+')':'');
const row=(label,value)=>el('div',{class:'metadata-line'},el('span',{},label),el('strong',{},value==null||value===''?'—':value));
const badge=(text,kind='')=>el('span',{class:'fs-badge '+kind},text);
const button=(label,onclick,cls='')=>el('button',{type:'button',class:cls,onclick:()=>Promise.resolve().then(onclick).catch(fail)},label);
const can=name=>ui.has(name);
const record=id=>ui.records.find(r=>r.id===id);
const narrow=()=>matchMedia('(max-width:760px)').matches;
const hue=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return h%360;};
// Day headings as the reference products write them ("Sat, Nov 14, 2026"), in the account's zone.
const dayHead=v=>fmt(v,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const localDay=v=>fmt(v,{year:'numeric',month:'2-digit',day:'2-digit'});
const monthShort=v=>fmt(v,{month:'short',year:'numeric'});
const weekdayTime=v=>fmt(v,{weekday:'short',hour:'numeric',minute:'2-digit',second:'2-digit'});
// Width over height of a tile; items without a pixel size are square.
const aspect=i=>i.width&&i.height?Math.min(3.2,Math.max(0.42,i.width/i.height)):1;
const megapixels=i=>i.width&&i.height?Math.round(i.width*i.height/1e6)+' MP':null;
const initials=name=>String(name||'?').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();
// The most common place among a day's items, for the muted second line under its heading.
function commonPlace(list){const n=new Map();for(const i of list){const p=placeOf(i);if(p)n.set(p,(n.get(p)||0)+1);}let best=null,c=0;for(const [p,k] of n)if(k>c){best=p;c=k;}return best;}
// The status line is shown only as a banner: a confirmation after one of the page's own writes, or
// an error. The routine line a refresh leaves ("All changes saved") is not shown.
const QUIET=['All changes saved','Connecting…',''];
function watchStatus(){
 const st=document.querySelector('#status');if(!st||st.dataset.fsWatched)return;st.dataset.fsWatched='1';
 // A view read that finishes just after the confirmation (the page reading again) keeps it in place.
 const sync=()=>{if(!st.dataset.error&&QUIET.includes(st.textContent)&&shown&&Date.now()<shown.until&&st.textContent!==shown.text){st.textContent=shown.text;return;}
  if(st.dataset.error)refreshOffer(st,()=>closeViewer());
  st.classList.toggle('fs-show',!st.dataset.error&&!QUIET.includes(st.textContent)&&st.dataset.dropped!==st.textContent);};
 new MutationObserver(sync).observe(st,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});sync();
}
const DONE={[T.update]:'Changes saved.',[T.trash]:'Moved to the trash.',[T.restore]:'Restored from the trash.',[T.purge]:'Deleted for good.',[T.create]:'Album created.',
 [T.edit]:'Album updated.',[T.remove]:'Album deleted.',[T.invite]:'Invitation sent.',[T.member]:'Member updated.',[T.save]:'Saved to your library.',[T.link]:'Link created.',
 [T.revoke]:'Link revoked.',[T.respond]:'Your answer was saved.'};
let shown=null;
// A confirmation is a toast in the corner (as Immich's); moving to another view takes it away.
function dropToast(){shown=null;const st=document.querySelector('#status');if(st&&!st.dataset.error){st.classList.remove('fs-show');st.dataset.dropped=st.textContent;}}
const confirmDone=name=>{const st=document.querySelector('#status');if(st&&!st.dataset.error){delete st.dataset.dropped;shown={text:DONE[name]||'Saved.',until:Date.now()+5000};st.textContent=shown.text;}};
// Type icons as inline SVG, so they draw with any font.
// Controls and marks are drawn as icons, as Immich draws them (its buttons carry their names as labels
// and tooltips); a button made of an icon keeps its name as aria-label and title.
const ICONS={photo:'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4',video:'M8 6l10 6-10 6z',screenshot:'M8 3h8v18H8z M11 18h2',trash:'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',album:'M4 4h16v16H4z M8 8h8v8H8z',
 back:'M20 12H5 M11 5l-7 7 7 7',add:'M4 6h11v11H4z M18 11v8 M14 15h8',share:'M20 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M9 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M20 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M8.7 10.8l6.6-3.9 M8.7 13.2l6.6 3.9',
 more:'M12 5h.01 M12 12h.01 M12 19h.01',refresh:'M19.5 12a7.5 7.5 0 1 1-2.2-5.3 M19.5 4v5h-5',select:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M8 12.2l2.8 2.8 5.2-5.8',
 check:'M5.5 12.5l4.2 4.2 8.8-9.4',heart:'M12 20.3s-7.8-4.7-7.8-10.4a4.3 4.3 0 0 1 7.8-2.5 4.3 4.3 0 0 1 7.8 2.5c0 5.7-7.8 10.4-7.8 10.4z',stack:'M4 9h11v11H4z M8 5h12v11',info:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M12 11v5.5 M12 7.6h.01',edit:'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4'};
const FILLED=new Set(['video','heart']);
function icon(kind){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','fs-glyph fs-glyph-'+kind);svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',ICONS[kind]);path.setAttribute('fill',FILLED.has(kind)?'currentColor':'none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width',kind==='more'?'3':'1.8');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');
 svg.append(path);return svg;
}
// A button drawn as an icon, named by its label (aria-label and tooltip).
const iconButton=(kind,label,onclick,cls='')=>{const b=el('button',{type:'button',class:('fs-icon-button '+cls).trim(),'aria-label':label,title:label,onclick:()=>Promise.resolve().then(onclick).catch(fail)});b.append(icon(kind));return b;};

// Pictures. Every record of the reference library (each item not deleted for good, and each member
// contribution) has a preview: a JPEG the Host serves as a page asset from the App's static root,
// /previews/<record id>.jpg (gui/public/previews/, built by scripts/build-previews.cjs). Previews are
// not App state and never come over MCP; they only say what a record looks like, and no write
// changes a picture. Tiles, covers, pickers and thumbnails show the preview. The viewer shows the
// record's viewer picture, /viewer/<record id>.jpg (gui/public/viewer/, the same photograph, long edge
// 1280 px or the photograph's own size if smaller), fitted to the viewer and never enlarged past its
// own pixels. For the 64 items that carry an image file the viewer still reads it through
// fernshelf.items.read (its name is shown in the details, its SHA-256 is kept on the picture); that
// file is 360 px, the runtime's asset size, so it is not what the viewer draws. An item the reference library does not hold
// shows the picture of the record its `picture` field names (the photo the event that added it
// named, or the contribution a saved copy came from); an added item whose event named none shows
// one of the packaged photographs, chosen from its ID, so no tile is ever an empty box.
const PREVIEWS=new Set(["ct-june-0001","ct-june-0002","ct-nico-0001","ct-nico-0002","ct-omar-0004","ct-omar-0005","ct-omar-0006","ct-omar-0007","ct-sam-0001","ct-sam-0002","ct-sam-0003","ct-sam-0004","ct-theo-0001","ct-theo-0002","ct-theo-0004","ct-theo-0005","it-2406-0101","it-2406-0102","it-2406-0103","it-2406-0461","it-2406-0462","it-2406-0463","it-2407-0104","it-2407-0105","it-2407-0106","it-2407-0414","it-2407-0432","it-2408-0107","it-2408-0108","it-2408-0109","it-2408-0110","it-2408-0111","it-2408-0112","it-2408-0464","it-2408-0465","it-2409-0113","it-2409-0114","it-2409-0115","it-2409-0116","it-2409-0117","it-2409-0118","it-2409-0119","it-2409-0120","it-2409-0121","it-2409-0122","it-2409-0123","it-2409-0124","it-2409-0397","it-2409-0415","it-2409-0433","it-2409-0466","it-2409-0467","it-2409-0468","it-2409-0469","it-2410-0125","it-2410-0126","it-2410-0127","it-2410-0128","it-2410-0129","it-2410-0130","it-2410-0131","it-2410-0132","it-2410-0453","it-2410-0454","it-2410-0455","it-2410-0456","it-2410-0457","it-2410-0458","it-2410-0459","it-2410-0460","it-2410-0470","it-2410-0471","it-2411-0133","it-2411-0134","it-2411-0135","it-2411-0136","it-2411-0137","it-2411-0138","it-2411-0139","it-2411-0140","it-2411-0141","it-2411-0142","it-2411-0143","it-2411-0144","it-2411-0145","it-2411-0146","it-2411-0147","it-2411-0148","it-2411-0149","it-2411-0150","it-2411-0151","it-2411-0152","it-2411-0153","it-2411-0154","it-2411-0155","it-2411-0398","it-2411-0416","it-2411-0434","it-2411-0472","it-2411-0473","it-2411-0474","it-2411-0475","it-2411-0476","it-2411-0477","it-2411-0478","it-2412-0156","it-2412-0157","it-2412-0158","it-2501-0159","it-2501-0160","it-2501-0161","it-2501-0162","it-2501-0163","it-2501-0164","it-2501-0165","it-2501-0166","it-2501-0167","it-2501-0168","it-2501-0399","it-2501-0417","it-2501-0479","it-2501-0480","it-2502-0169","it-2503-0170","it-2503-0171","it-2503-0172","it-2503-0173","it-2503-0174","it-2503-0175","it-2503-0176","it-2503-0177","it-2503-0178","it-2503-0179","it-2503-0180","it-2503-0181","it-2503-0182","it-2503-0183","it-2503-0184","it-2503-0185","it-2503-0186","it-2503-0187","it-2503-0188","it-2503-0189","it-2503-0190","it-2503-0191","it-2503-0192","it-2503-0193","it-2503-0194","it-2503-0195","it-2503-0196","it-2503-0400","it-2503-0418","it-2503-0481","it-2503-0482","it-2503-0483","it-2503-0484","it-2503-0485","it-2504-0197","it-2504-0198","it-2504-0199","it-2504-0200","it-2504-0201","it-2504-0202","it-2504-0203","it-2504-0204","it-2504-0205","it-2504-0206","it-2504-0207","it-2504-0208","it-2504-0209","it-2504-0210","it-2504-0211","it-2504-0212","it-2504-0213","it-2504-0214","it-2504-0215","it-2504-0216","it-2504-0217","it-2504-0218","it-2504-0219","it-2504-0220","it-2504-0221","it-2504-0222","it-2504-0223","it-2504-0224","it-2504-0225","it-2504-0226","it-2504-0227","it-2504-0228","it-2504-0229","it-2504-0230","it-2504-0231","it-2504-0232","it-2504-0233","it-2504-0234","it-2504-0235","it-2504-0236","it-2504-0237","it-2504-0238","it-2504-0239","it-2504-0240","it-2504-0241","it-2504-0242","it-2504-0243","it-2504-0244","it-2504-0245","it-2504-0246","it-2504-0247","it-2504-0248","it-2504-0249","it-2504-0401","it-2504-0419","it-2504-0486","it-2504-0487","it-2504-0488","it-2504-0490","it-2504-0491","it-2504-0492","it-2505-0250","it-2505-0251","it-2505-0252","it-2505-0253","it-2505-0254","it-2505-0255","it-2505-0256","it-2505-0258","it-2505-0259","it-2505-0261","it-2505-0262","it-2505-0264","it-2505-0266","it-2505-0267","it-2505-0268","it-2505-0269","it-2505-0270","it-2505-0271","it-2505-0272","it-2505-0273","it-2505-0274","it-2505-0275","it-2505-0276","it-2505-0277","it-2505-0278","it-2505-0279","it-2505-0280","it-2505-0281","it-2505-0282","it-2505-0283","it-2505-0284","it-2505-0402","it-2505-0403","it-2505-0420","it-2505-0421","it-2505-0493","it-2505-0494","it-2505-0495","it-2505-0496","it-2505-0497","it-2506-0285","it-2506-0286","it-2506-0287","it-2506-0288","it-2506-0289","it-2506-0498","it-2507-0290","it-2507-0291","it-2507-0292","it-2507-0293","it-2507-0294","it-2507-0404","it-2507-0422","it-2508-0295","it-2508-0296","it-2509-0297","it-2509-0298","it-2509-0299","it-2509-0300","it-2509-0301","it-2509-0499","it-2510-0302","it-2510-0303","it-2510-0304","it-2510-0305","it-2510-0307","it-2510-0405","it-2510-0423","it-2510-0500","it-2511-0309","it-2511-0311","it-2511-0312","it-2511-0501","it-2512-0313","it-2512-0314","it-2512-0315","it-2512-0316","it-2512-0317","it-2512-0406","it-2512-0424","it-2601-0319","it-2601-0320","it-2601-0435","it-2601-0445","it-2602-0321","it-2602-0436","it-2602-0446","it-2603-0323","it-2603-0324","it-2603-0325","it-2603-0327","it-2603-0328","it-2603-0407","it-2603-0425","it-2603-0437","it-2603-0447","it-2603-0502","it-2604-0329","it-2604-0330","it-2604-0331","it-2604-0332","it-2604-0333","it-2604-0334","it-2604-0335","it-2604-0336","it-2604-0338","it-2604-0408","it-2604-0426","it-2604-0438","it-2604-0448","it-2605-0340","it-2605-0341","it-2605-0343","it-2605-0344","it-2605-0345","it-2605-0346","it-2605-0347","it-2605-0348","it-2605-0349","it-2605-0409","it-2605-0427","it-2605-0439","it-2605-0449","it-2606-0350","it-2606-0352","it-2606-0353","it-2606-0355","it-2606-0440","it-2606-0450","it-2607-0356","it-2607-0357","it-2607-0358","it-2607-0410","it-2607-0428","it-2607-0441","it-2607-0451","it-2608-0359","it-2608-0360","it-2608-0361","it-2608-0362","it-2608-0364","it-2608-0411","it-2608-0429","it-2608-0442","it-2608-0452","it-2609-0366","it-2609-0368","it-2609-0443","it-2610-0369","it-2610-0370","it-2610-0371","it-2610-0372","it-2610-0373","it-2610-0374","it-2610-0375","it-2610-0376","it-2610-0377","it-2610-0378","it-2610-0379","it-2610-0380","it-2610-0381","it-2610-0382","it-2610-0383","it-2610-0384","it-2610-0385","it-2610-0386","it-2610-0387","it-2610-0388","it-2610-0389","it-2610-0390","it-2610-0391","it-2610-0412","it-2610-0413","it-2610-0430","it-2610-0431","it-2610-0444","it-2610-0949","it-2611-0392","it-2611-0393","it-2611-0394","it-2611-0395","it-2611-0489","it-2611-0503","it-2611-0504","it-2611-0505","it-2611-0506","it-2611-0507","it-2611-0508","it-2611-0509","it-2611-0510","it-2611-0511","it-2611-0512","it-2611-0513","it-2611-0514","it-2611-0515","it-2611-0516","it-2611-0931","it-2611-0932","it-2611-0933","it-2611-0934","it-2611-0935","it-2611-0936","it-2611-0937","it-2611-0940","it-2611-0941","it-2611-0942","it-2611-0943","it-2611-0950","it-2611-0952","it-2611-0955","it-2611-0957","it-2611-0960","it-2612-0517","it-2612-0518","it-2612-0519","it-2612-0520","it-2612-0521","it-2612-0522","it-2612-0523","it-2612-0524","it-2612-0525","it-2612-0526","it-2612-0527","it-2612-0528","it-2612-0529","it-2612-0530","it-2612-0531","it-2612-0532","it-2612-0533","it-2612-0534","it-2612-0535","it-2612-0536","it-2612-0537","it-2612-0538","it-2612-0539","it-2612-0540","it-2612-0541"]); // filled in by scripts/build-previews.cjs
const STAND_INS=[...PREVIEWS].filter(id=>id.startsWith('it-'));
const named=item=>item.picture||item.saved_from?.contribution_id||null;
const previewId=item=>PREVIEWS.has(item.id)?item.id:PREVIEWS.has(named(item))?named(item):STAND_INS.length?STAND_INS[[...String(item.id)].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7)%STAND_INS.length]:null;
// Each MCP call costs a full state read in Core, and the Agent process answers one call at a time,
// so MCP reads made for pictures (image bytes) go through a short queue
// (two in flight) and never hold up a click for long.
const queue=[];let inFlight=0;
// An item's image file never changes (no write replaces it, and a purged item is never read again),
// so its bytes are the one thing kept for the life of the page. Everything else is read again
// whenever the view is read again.
const images=new Map();
// While another process (Infra, another MCP client) commits, Core answers a read "App is locked;
// retry later". Reads of this page retry that answer a few times before giving up.
async function read(name,args){for(let i=0;;i++){try{return await ui.call(name,args);}catch(e){if(!/locked/i.test(e.message)||i>=5)throw e;await new Promise(r=>setTimeout(r,250*(i+1)));}}}

// ---------- versions ----------
// Core keeps one version for the whole library, and every read answers with it. `seen` is the
// version at which every list the current view shows was read: the view is read as one batch, and
// the batch is read again until all its answers carry the same version. Every write first sends the
// version of the read that produced what the person was looking at when they decided:
// - a form reads the record it shows when it opens and sends that read's version;
// - a confirmation, chooser or other dialog drawn from the view keeps `seen` as it was when the
//   dialog opened, and sends that;
// - a plain button sends `seen` as it was when the button was drawn.
// Core refuses that write (stale_version) if anything at all committed since. The page then reads
// again the one thing the write changes (its subject: the photo, the album, the member, the link,
// the request, the items in the trash) and compares it with what the person saw. If the subject is
// as it was shown, the change elsewhere was unrelated, and the write is sent again with the version
// of that new read; if the subject itself changed (the album was deleted or renamed, the member has
// already left, the item was restored or deleted for good, the caption was edited elsewhere), the
// write is not sent: the page says exactly what changed, keeps what was typed and chosen, and takes
// the new state as what is shown, so Save after reading the message applies the change to it.
// A later read that answers with a newer version than `seen` means the view is out of date, and the
// page reads the whole view again, also behind an open dialog.
let seen=null,loadingView=false,writing=false,staleTimer=null,picked=null;
const same=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.revision===b.revision;
const newer=(v,than)=>!!v&&!!than&&(v.epoch>than.epoch||(v.epoch===than.epoch&&v.revision>than.revision));
function noticed(version){
 if(loadingView||writing||bulkRun||staleTimer||!newer(version,seen))return;
 // The item the person last opened stays open, even if its panel had not finished loading.
 staleTimer=setTimeout(()=>{staleTimer=null;if(!loadingView&&!writing)ui.refresh(picked||ui.selected?.id).catch(fail);},0);
}
// A read made after the view was drawn (images, "who can see this", album covers, form contents).
const look=(name,args)=>read(name,args).then(r=>{noticed(r.version);return r;});
// The job runs on a later turn, so a picture box made just now is in the page by then.
function later(job,first=false){return new Promise((resolve,reject)=>{queue[first?'unshift':'push']({job,resolve,reject});setTimeout(pump,0);});}
function pump(){while(inFlight<2&&queue.length){const {job,resolve,reject}=queue.shift();inFlight++;job().then(resolve,reject).finally(()=>{inFlight--;pump();});}}
// A tile is the picture alone; its box is sized from the record's width and height before the picture
// arrives, and the browser fetches pictures well ahead of the window (lazy loading). Captions are
// never printed on a tile: they are its accessible name and tooltip.
const TYPE_ICON=i=>i.state==='trashed'?'trash':i.kind==='video'?'video':i.source==='screenshot'?'screenshot':'photo';
function picture(box,src,item,{large=false,natural=false,viewer=false,data={}}={}){
 if(viewer&&src.startsWith('/previews/'))src='/viewer/'+src.slice(10);
 const img=el('img',{src,alt:item.caption||titleOf(item),decoding:'async',loading:large?'eager':'lazy',...data});
 img.addEventListener('error',()=>{box.dataset.failed='true';});
 // In the viewer the picture's own box is the fitted photograph (its aspect ratio), centred in the area, as Immich's.
 if(large){box.style.setProperty('--a',String(aspect(item)));img.addEventListener('load',()=>{if(img.naturalWidth&&img.naturalHeight){box.style.setProperty('--a',String(img.naturalWidth/img.naturalHeight));box.style.setProperty('--nw',img.naturalWidth+'px');box.style.setProperty('--nh',img.naturalHeight+'px');}});}
 box.replaceChildren(img);box.classList.remove('pending','none');box.classList.add('loaded');box.classList.toggle('natural',natural);
 return img;
}
function media(item,{large=false,known=true,onImage=null,eager=false}={}){
 const box=el('div',{class:'fs-media'+(large?' large':''),'data-kind':item.kind});
 const note=item.state==='trashed'?'In the trash':item.backed_up===false?'Waiting to back up':item.kind==='video'?'Video · metadata only':'No image file';
 const hasFile=item.has_file??(item.file?true:!known),reading=large&&hasFile&&item.state!=='trashed'&&item.state!=='purged'&&can(T.read);
 const pid=previewId(item),src=pid?'/previews/'+pid+'.jpg':null;
 if(src)picture(box,src,item,{large:large||eager,viewer:large});
 else{box.classList.add(reading?'pending':'none');box.append(icon(TYPE_ICON(item)));if(large)box.append(el('small',{},reading?'Loading image…':note));}
 if(reading){
  // The viewer: the image file through items.read on the Agent connection.
  const show=img=>{box.dataset.sha256=img.sha256;box.querySelector('img')?.setAttribute('data-sha256',img.sha256);onImage?.(img);};
  const load=()=>(images.has(item.id)?Promise.resolve(images.get(item.id)):later(()=>box.isConnected?look(T.read,{id:item.id}):Promise.resolve(null),true).then(r=>{
   if(!r)return null;
   const bytes=Uint8Array.from(atob(r.file.base64),c=>c.charCodeAt(0)),img={url:URL.createObjectURL(new Blob([bytes],{type:r.file.mime_type})),sha256:r.file.sha256,filename:r.file.filename};
   images.set(item.id,img);return img;
  })).then(img=>{if(img)show(img);})
   .catch(e=>{box.dataset.refused=e.code||'unavailable';if(box.querySelector('img'))return;box.classList.remove('pending');box.classList.add('none');const small=box.querySelector('small');if(small)small.textContent=e.code==='no_file'?note:'Image not available';});
  load();
 }
 return box;
}
const duration=ms=>{const s=Math.round(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
// A tile: the picture with small overlays (favourite bottom left; stack count, video or days left
// top right; a select circle top left that shows on hover and focus). Clicking it opens the viewer;
// clicking the circle, or any tile while selecting, selects instead.
function tile(item,{selectable=true,label,known=true,open=null}={}){
 const name=label||titleOf(item);
 const b=el('button',{type:'button',class:'fs-tile record'+(chosen.has(item.id)?' chosen':''),'data-record-id':item.id,'aria-pressed':String(item.id===ui.selected?.id),
  'aria-label':name,title:name,onclick:ev=>{
   const circle=ev.target.closest?.('.fs-check');
   if(selectable&&(picking||circle)&&bulkWrites()){
    if(!picking){picking=true;document.querySelector('.fs-pane')?.classList.add('picking');}
    chosen.has(item.id)?chosen.delete(item.id):chosen.add(item.id);b.classList.toggle('chosen',chosen.has(item.id));updateBulk();return;
   }
   picked=item.id;(open||openViewer)(item.id);
  }},media(item,{known}));
 b.style.setProperty('--a',String(aspect(item)));
 const marks=el('span',{class:'fs-marks'}),corner=el('span',{class:'fs-corner'});
 if(item.favorite)marks.append(el('span',{class:'fs-heart',role:'img','aria-label':'Favourite'},icon('heart')));
 if(item.backed_up===false)marks.append(badge('Waiting'));
 if(item.state==='trashed'&&item.days_left!=null)corner.append(badge(item.days_left===0?'Today':plural(item.days_left,'day'),item.days_left<=3?'urgent':'days'));
 else if(item.stack_size>1){const m=badge(String(item.stack_size),'stack');m.title='Stack of '+item.stack_size;m.append(icon('stack'));corner.append(m);}
 else if(item.kind==='video'){const m=badge(item.duration_ms?duration(item.duration_ms):'','video');m.setAttribute('role','img');m.setAttribute('aria-label','Video'+(item.duration_ms?' '+duration(item.duration_ms):''));m.append(icon('video'));corner.append(m);}
 const check=el('span',{class:'fs-check',title:'Select'});check.append(icon('check'));
 b.append(marks,corner,check);
 return b;
}

// ---------- pointer and focus ----------
// A click that opens or closes the viewer, a dialog or a confirmation, or moves to another view,
// changes what lies under the pointer. For a short moment after that, a clear layer covers what has
// just appeared, so the second click of a double click (or a double tap) lands on nothing instead of
// on a control that was not there when the person pressed: one rule for every such click.
const SHIELD_MS=450;
function shield(layer=document.body){const s=el('div',{class:'fs-shield','aria-hidden':'true'});layer.append(s);setTimeout(()=>s.remove(),SHIELD_MS);}
// What identifies a control well enough to find it again after its view is drawn anew.
function focusKey(n){
 if(!n||n===document.body||!n.isConnected)return null;
 return {node:n,record:n.closest('[data-record-id]')?.dataset.recordId||null,label:n.getAttribute('aria-label'),text:n.textContent.trim(),viewer:!!n.closest('dialog.fs-viewer')};
}
function findAgain(k){
 if(!k)return null;if(k.node.isConnected)return k.node;
 const scope=k.viewer?document.querySelector('dialog.fs-viewer[open]'):document.querySelector('#app');if(!scope)return null;
 const all=[...scope.querySelectorAll('button,summary,[tabindex],input,select,textarea')].filter(n=>n.getClientRects().length);
 const same=n=>(k.label?n.getAttribute('aria-label')===k.label:n.textContent.trim()===k.text);
 return all.find(n=>same(n)&&(n.closest('[data-record-id]')?.dataset.recordId||null)===k.record)||all.find(same)||(k.record?scope.querySelector('[data-record-id="'+CSS.escape(k.record)+'"]'):null);
}
// Focus goes back now and, if the control is drawn again by the read that follows a write, once more then.
let focusAfterDraw=null;
function returnFocus(k){if(!k)return;const n=findAgain(k);n?.focus({preventScroll:true});focusAfterDraw=k;setTimeout(()=>{if(focusAfterDraw===k)focusAfterDraw=null;},4000);}
function redrawn(){const k=focusAfterDraw;if(!k)return;const a=document.activeElement;if(a&&a!==document.body&&a.isConnected&&!a.closest('dialog.fs-dialog'))return;setTimeout(()=>findAgain(k)?.focus({preventScroll:true}),0);}
// A message that asks for a refresh carries a Refresh button of its own, so it is reachable at any width.
function refreshOffer(box,before=()=>{}){
 if(!/refresh/i.test(box.textContent)||box.querySelector('.fs-refresh-now'))return;
 box.append(' ',el('button',{type:'button',class:'fs-refresh-now',onclick:()=>{before();ui.refresh().catch(fail);}},'Refresh'));
}

// ---------- dialogs ----------
// Fernshelf's forms show only the fields a person fills in; record IDs, decisions and other fixed
// arguments are set by the button that opened the form and are never fields. Each form first reads
// the record it shows, fills its fields from that read and sends that read's version, so a change
// committed after the form opened is refused as stale and never overwritten. A form is offered only
// when the live Agent discovery lists its tool; a field a task policy denies is refused by Core
// (permission_denied) and the form says so.
const localInput=v=>{if(!v)return '';const d=new Date(v);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
// The same instant written in the browser's zone, as the datetime-local fields show and read it.
const browserTime=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(v)):'—';
// A date field is read only when it is complete: a partly typed date or a year that is not four
// digits is an error shown at the field (nothing is sent), never read as "no date".
function fieldError(n,text){
 n.setAttribute('aria-invalid','true');const wrap=n.closest('label');let m=wrap?.querySelector('.fs-field-error');
 if(!m){m=el('small',{class:'fs-field-error',role:'alert'});wrap?.append(m);}
 m.textContent=text;n.focus();
 n.addEventListener('input',()=>{n.removeAttribute('aria-invalid');m.remove();},{once:true});
 return Object.assign(Error(text),{code:'invalid_field',atField:true});
}
function dateValue(n){
 if(n.validity.badInput)throw fieldError(n,'Enter the whole date and time (month, day, year, hour and minute), or clear the field.');
 if(!n.value)return '';
 const year=Number(n.value.split('-')[0]),t=Date.parse(n.value);
 if(!(year>=1000&&year<=9999)||!Number.isFinite(t))throw fieldError(n,'Enter a year with four digits.');
 return new Date(t).toISOString();
}
// The same for a date without a time (the Filters panel's From and To).
function dayValue(n){
 if(n.validity.badInput)throw fieldError(n,'Enter the whole date (month, day and year), or clear the field.');
 if(n.value&&!/^\d{4}-/.test(n.value))throw fieldError(n,'Enter a year with four digits.');
 return n.value;
}
const YESNO=[{value:'true',label:'Yes'},{value:'false',label:'No'}];
const ROLES=[{value:'viewer',label:'Viewer'},{value:'contributor',label:'Contributor'}];
function input(f){
 let n;const key=f.path||f.key;
 if(f.type==='select'){n=el('select',{'data-field':key,required:!!f.required});for(const o of f.options)n.append(el('option',{value:o.value},o.label));if(f.value!=null)n.value=String(f.value);}
 else if(f.type==='datetime'){n=el('input',{type:'datetime-local','data-field':key});n.value=localInput(f.value);}
 else{n=el(f.type==='textarea'?'textarea':'input',{...(f.type==='textarea'?{rows:3}:{type:'text'}),'data-field':key,required:!!f.required,maxlength:f.max});n.value=f.value??'';}
 return n;
}
// open({title, submit, tool, load, fields, args}): `load` reads what the form shows and returns
// {version, ...}; `fields(got)` lists the fields; `args(values, got)` builds the write; `refused(e,
// sent, got)`, if given, may name the rule a refusal broke (e.say) from what the form read.
// One form opens at a time: a second press on an opener while its form is still being read does nothing.
let opening=false;
async function openForm({title,submit,tool,load,fields,args,intro,refused,check,after}){
 if(opening)return null;
 opening=true;let got;
 try{got=await load();}finally{opening=false;}
 const list=fields(got),inputs={};
 const body=[...(intro?[intro(got)]:[]),...list.map(f=>{const n=inputs[f.key]=input(f);return el('label',{class:'field'},el('span',{},f.label+(f.required?' *':'')),f.help?el('small',{},f.help):null,n);})];
 const d=dialog(title,body,{confirm:submit,run:async()=>{
  const values={};
  for(const [k,n] of Object.entries(inputs))values[k]=n.type==='datetime-local'?dateValue(n):n.value;
  const sent=args(values,got);
  try{const result=await write(tool,sent,{version:got.version,check:check(sent,got),wait:!!after});await after?.(result);}
  catch(e){refused?.(e,sent,got);throw e;}
 }});
 d.classList.add('fs-form');
 d.querySelector('[data-field]')?.focus();
 return d;
}
// The forms. Each names its record through the button that opened it.
const albumNow=async id=>{const r=await look(T.album,{id});return {version:r.version,album:r.album};};
const memberNow=(a,personId)=>a.members.find(m=>m.person_id===personId);
const noChange=()=>{throw Error('No changes to save.');};
function editDetails(id){
 return openForm({title:'Edit details',submit:'Save',tool:T.update,
  load:async()=>{const r=await look(T.get,{id});return {version:r.version,item:r.item};},
  fields:({item})=>[
   {key:'caption',path:'patch.caption',label:'Caption',type:'textarea',max:2000,value:item.caption,help:'Leave empty to remove the caption.'},
   {key:'favorite',path:'patch.favorite',label:'Favourite',type:'select',options:YESNO,value:item.favorite},
   {key:'archived',path:'patch.archived',label:'Archived',type:'select',options:YESNO,value:item.archived},
   {key:'taken_at',path:'patch.taken_at',label:'Corrected capture time',type:'datetime',value:item.taken_at,help:'Currently '+browserTime(item.taken_at)+'. In your browser’s local time.'}],
  // Only the fields this form changes are compared with the item as read again: an edit elsewhere to a field left alone is kept.
  check:({patch},{item})=>itemCheck(id,item,Object.keys(patch)),
  args:(v,{item})=>{
   const patch={};
   if('caption' in v){const c=v.caption.trim()||null;if(c!==item.caption)patch.caption=c;}
   for(const k of ['favorite','archived'])if(k in v&&(v[k]==='true')!==item[k])patch[k]=v[k]==='true';
   if(v.taken_at&&Math.floor(Date.parse(v.taken_at)/60000)!==Math.floor(Date.parse(item.taken_at)/60000))patch.taken_at=v.taken_at;
   if(!Object.keys(patch).length)noChange();
   return {id,patch};
  },
  // The App refuses a capture time later than when the item was added; its message is written for
  // the Agent, so the page compares the time sent with the added time it read and names that rule.
  refused:(e,{patch},{item})=>{
   if(e.code==='invalid_arguments'&&patch.taken_at&&Date.parse(patch.taken_at)>Date.parse(item.added_at))
    e.say='Corrected capture time must not be later than when the '+(item.kind==='video'?'video':'photo')+' was added, '+browserTime(item.added_at)+' (your browser’s local time).';
  }});
}
function renameAlbum(id){
 return openForm({title:'Rename album',submit:'Rename',tool:T.edit,load:()=>albumNow(id),
  check:(sent,got)=>albumCheck(id,a=>{if(a.title===got.album.title)return null;const was=got.album.title;got.album.title=a.title;return '“'+was+'” was renamed elsewhere to “'+a.title+'”. Check the new title, then rename again or cancel.';}),
  fields:({album})=>[{key:'title',label:'Album title',max:120,value:album.title,required:true}],
  args:(v,{album})=>{const title=v.title.trim();if(!title)throw Error('Enter a title.');if(title===album.title)noChange();return {id,title};}});
}
function invite(id){
 return openForm({title:'Invite to an album',submit:'Send invitation',tool:T.invite,load:()=>albumNow(id),check:()=>albumCheck(id),
  intro:({album})=>el('p',{class:'muted'},'Invite someone to “'+album.title+'”. Viewers see the album; contributors can also add their own photos.'),
  fields:({album})=>{const current=new Set(album.members.filter(m=>['invited','joined'].includes(m.status)).map(m=>m.person_id));
   return [{key:'person_id',label:'Person',type:'select',required:true,options:(A.people||[]).filter(p=>!current.has(p.person_id)&&p.person_id!==A.account?.owner_person_id).map(p=>({value:p.person_id,label:p.display_name}))},
    {key:'role',label:'Role',type:'select',required:true,options:ROLES,value:'viewer'}];},
  args:v=>{if(!v.person_id)throw Error('Everyone you know is already invited.');return {id,person_id:v.person_id,role:v.role};}});
}
function changeRole(id,personId){
 return openForm({title:'Change role',submit:'Save role',tool:T.member,load:()=>albumNow(id),
  check:(sent,got)=>{const m=memberNow(got.album,personId)||{};return memberCheck(id,personId,m,{role:true});},
  intro:({album})=>el('p',{class:'muted'},(memberNow(album,personId)?.display_name||personName(personId))+' in “'+album.title+'”.'),
  fields:({album})=>[{key:'role',label:'Role',type:'select',required:true,options:ROLES,value:memberNow(album,personId)?.role}],
  args:(v,{album})=>{if(v.role===memberNow(album,personId)?.role)noChange();return {id,person_id:personId,role:v.role};}});
}
function createLink(id){
 return openForm({title:'Create a link',submit:'Create link',tool:T.link,load:()=>albumNow(id),check:()=>albumCheck(id),
  intro:({album})=>el('p',{class:'muted'},'Anyone with the link can see “'+album.title+'” until it expires or you revoke it.'),
  fields:()=>[{key:'expires_at',label:'Expire after',type:'datetime',help:'Leave empty for a link that does not expire. In your browser’s local time.'}],
  args:v=>({id,...(v.expires_at?{expires_at:v.expires_at}:{})})}).then(d=>{
   // Presets fill the exact field, counted from the library's own time (the storage read's as_of).
   const field=d.querySelector('[data-field=expires_at]'),from=Date.parse(A.storage?.as_of)||Date.now();
   const shift=(n,unit)=>{const t=new Date(from);if(unit==='d')t.setTime(from+n*864e5);else t.setMonth(t.getMonth()+n);return t.toISOString();};
   const chips=el('div',{class:'fs-presets',role:'group','aria-label':'Expiry presets'});
   for(const [label,value] of [['Never',''],['in 1 day',shift(1,'d')],['in 7 days',shift(7,'d')],['in 30 days',shift(30,'d')],['in 3 months',shift(3,'m')],['in 1 year',shift(12,'m')]])
    chips.append(el('button',{type:'button',class:'fs-preset',onclick:()=>{field.value=value?localInput(value):'';for(const c of chips.children)c.setAttribute('aria-pressed',String(c.textContent===label));}},label));
   field.closest('label').after(chips);return d;});
}
// New album: a form of this page (not the shared schema form), so that a change elsewhere in the
// library while it is open does not stop it: a new album has nothing that could have changed.
function createAlbum(){
 return openForm({title:'New album',submit:'Create album',tool:T.create,load:async()=>({version:seen}),check:()=>fresh,
  fields:()=>[{key:'title',label:'Album title',max:120,required:true}],
  args:v=>{const title=v.title.trim();if(!title)throw Error('Enter a title.');return {title};},
  after:r=>ui.navigate('album:'+r.id)});
}
function answer(id,decision){
 return openForm({title:decision==='honor'?'Honour this request':'Decline this request',submit:decision==='honor'?'Honour request':'Decline request',tool:T.respond,
  load:async()=>{const r=await look(T.removals,{});return {version:r.version,request:r.removals.find(x=>x.id===id)};},
  check:(sent,{request})=>async()=>{const r=await read(T.removals,{}),now=r.removals.find(x=>x.id===id);
   if(!now)throw changed('This request no longer exists.');
   if(request&&now.state!==request.state)throw changed('This request was '+(now.state==='withdrawn'?'withdrawn by '+now.from.display_name:stateName(now.state).toLowerCase())+' elsewhere since this was opened.');
   return r;},
  intro:({request})=>el('p',{class:'muted'},request?(request.from.display_name+' asked '+when(request.requested_at)+'. '+(decision==='honor'?'Honouring takes the photos down from the albums and links the request covers.':'Declining leaves the photos where they are.')):'This request no longer exists.'),
  fields:()=>[{key:'note',label:'Note to the requester',type:'textarea',max:2000,help:'Optional. Kept with your answer.'}],
  args:v=>({id,decision,...(v.note?.trim()?{note:v.note.trim()}:{})})});
}
// One dialog at a time: opening one closes any other. Enter in a one-line field confirms (not in a
// confirmation that deletes or removes something). When the dialog closes, keyboard focus returns to
// the control that opened it, or to the same control drawn again after the view is read again.
function dialog(title,body,{confirm,danger=false,run}={}){
 for(const other of document.querySelectorAll('dialog.fs-dialog[open]'))other.close();
 const opener=focusKey(document.activeElement);
 const error=el('p',{role:'alert',class:'form-error'});
 const d=el('dialog',{class:'fs-dialog','aria-label':title});
 const done=el('button',{type:'button',onclick:()=>d.close()},confirm?'Cancel':'Close');
 const actions=el('div',{class:'form-actions'},done);
 if(confirm){
  const go=el('button',{type:'submit',class:danger?'primary danger':'primary'},confirm);
  actions.append(go);
  go.addEventListener('click',async()=>{
   if(go.disabled)return;
   go.disabled=true;error.textContent='';delete error.dataset.code;
   try{await run(d);d.close();}catch(e){if(!e.atField){error.textContent=e.say||say(e);refreshOffer(error,()=>d.close());}error.dataset.code=e.code||'request_failed';}
   finally{go.disabled=false;}
  });
  if(!danger)d.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('input:not([type=checkbox]):not([type=search])')){e.preventDefault();go.click();}});
 }
 d.append(el('h2',{},title),el('div',{class:'fs-dialog-body'},body),error,actions);
 d.addEventListener('close',()=>{d.remove();returnFocus(opener);});document.body.append(d);d.showModal();shield(d);
 return d;
}
// A write sends the version its caller captured (see "versions" above; there is no default) and
// reuses its request ID if the same change is retried after a failure, so a write whose answer was
// lost commits once. While the view is being read again, only forms (which carry their own read)
// write; a control drawn from the view is refused as stale. After a write the whole view is read
// again; a dialog closes as soon as its write commits (wait: false) while that read goes on behind it.
// `check` reads the write's subject again (see "versions" above) and returns that read (its version
// is the one to send), or throws `changed` with the sentence that says what changed.
const pendingWrites=new Map();
async function write(name,args,{version,check,keepId=ui.selected?.id,wait=true,refresh=true}={}){
 if(writing)throw Error('Another change is still being saved.');
 const key=name+JSON.stringify(args),app=document.querySelector('#app');
 writing=true;app.setAttribute('aria-busy','true');
 let result;
 try{
  // A write whose answer was lost is sent again unchanged (same request ID and version), so it commits once.
  let v=loadingView?null:version;
  for(let attempt=0;;attempt++){
   if(!pendingWrites.has(key)){if(!v)v=(await check()).version;pendingWrites.set(key,{id:'web-'+crypto.randomUUID(),version:v});}
   const p=pendingWrites.get(key);
   try{result=await ui.call(name,{...structuredClone(args),expected_version:structuredClone(p.version),request_id:p.id});pendingWrites.delete(key);break;}
   catch(e){if(e.code!=='stale_version'||attempt>=4)throw e;pendingWrites.delete(key);v=(await check()).version;}
  }
 }
 catch(e){app.setAttribute('aria-busy','false');throw e;}
 finally{writing=false;}
 // A step of several writes (see chain) reads the view once, after the last one.
 if(!refresh){app.setAttribute('aria-busy','false');return result;}
 const after=ui.refresh(keepId).then(()=>{confirmDone(name);report(name,args,result);});
 if(wait)await after;else after.catch(fail);
 return result;
}
// ---------- what a write changes ----------
const changed=text=>Object.assign(Error(text),{code:'changed',say:text});
async function readOr(name,args,gone){try{return await read(name,args);}catch(e){if(e.code==='not_found')throw changed(gone);throw e;}}
const THING=i=>i?.kind==='video'?'video':'photo';
// One item: its state, and the fields the write changes, as shown.
const itemCheck=(id,shown,fields=[])=>async()=>{
 const r=await readOr(T.get,{id},'This '+THING(shown)+' no longer exists.'),i=r.item;
 if(i.state!==shown.state)throw changed(i.state==='trashed'?'This '+THING(i)+' was moved to the trash elsewhere.':i.state==='purged'?'This '+THING(i)+' was deleted for good elsewhere.':'This '+THING(i)+' was restored from the trash elsewhere.');
 const diff=fields.filter(k=>JSON.stringify(i[k]??null)!==JSON.stringify(shown[k]??null));
 if(diff.length){for(const k of diff)shown[k]=i[k];throw changed('The '+diff.map(k=>FIELDS[k]||human(k)).join(' and ')+' of this '+THING(i)+' changed elsewhere since this was opened. Check it, then save again or cancel.');}
 return r;
};
// Several items: each is still in the state the page showed it in (active or in the trash).
const idsCheck=(ids,state)=>async()=>{
 const first=await read(T.search,{state,collapse_stacks:false,limit:200}),rows=[...first.rows];
 for(let o=200;o<first.total;o+=200)rows.push(...(await read(T.search,{state,collapse_stacks:false,limit:200,cursor:String(o)})).rows);
 const here=new Set(rows.map(r=>r.id)),gone=ids.filter(id=>!here.has(id));
 if(gone.length)throw changed((gone.length===ids.length?(ids.length===1?'This item':'These items'):plural(gone.length,'item')+' of these')+(state==='trashed'?' left the trash elsewhere (restored or deleted for good)':' left the library view elsewhere (moved to the trash or deleted)')+' since this was shown. Nothing was changed.');
 return first;
};
// An album: it still exists, and `test` (given the album as read now) names anything else that changed.
const albumCheck=(id,test)=>async()=>{
 const r=await readOr(T.album,{id},'This album no longer exists.');
 if(r.album.deleted_at)throw changed('“'+r.album.title+'” was deleted elsewhere.');
 const problem=test?.(r.album);if(problem)throw changed(problem);
 return r;
};
const memberCheck=(id,personId,shown,{role=false}={})=>albumCheck(id,a=>{const m=a.members.find(x=>x.person_id===personId),name=m?.display_name||personName(personId);
 if(!m||!['invited','joined'].includes(m.status))return name+' is no longer a member of “'+a.title+'”'+(m?' ('+stateName(m.status).toLowerCase()+' elsewhere)':'')+'.';
 if(role&&m.role!==shown.role){const was=shown.role;shown.role=m.role;return name+'’s role in “'+a.title+'” was changed elsewhere from '+stateName(was)+' to '+stateName(m.role)+'. Check it, then save again or cancel.';}});
const linkCheck=(albumId,linkId)=>albumCheck(albumId,a=>{const l=a.links.find(x=>x.id===linkId);return !l||l.state!=='active'?'This link is no longer active (it was revoked or has expired).':null;});
// A write with no subject (a new album) only needs the current version.
const fresh=()=>read(T.account,{});

function report(name,args,result){
 const parts=[];
 if(result.warnings?.length)parts.push(el('h3',{},'Shown again to people who asked for removal'),el('ul',{class:'fs-list'},result.warnings.map(w=>el('li',{},
  personName(w.person_id)+' asked for “'+labelFor(w.item_id)+'” to be taken down, and that was honoured on '+day(w.honored_at)+'. This change shows it to people again.'))));
 if(name===T.respond&&args.decision==='honor'){
  parts.push(el('h3',{},'Taken down'),el('ul',{class:'fs-list'},result.cleared.length?result.cleared.map(c=>el('li',{},labelFor(c.item_id)+' — removed from '+plural(c.album_ids.length,'album')+(c.link_ids.length?' and '+plural(c.link_ids.length,'link'):''))):el('li',{},'Nothing was shared, so nothing had to be removed.')));
  if(result.not_removable.length)parts.push(el('h3',{},'Not yours to remove'),el('ul',{class:'fs-list'},result.not_removable.map(id=>el('li',{},contributionLabel(id)+': only the member who added it can take it down.'))));
  const viewed=result.already_seen.filter(s=>s.views.length||s.saves.length);
  if(viewed.length)parts.push(el('h3',{},'Already seen — cannot be called back'),el('ul',{class:'fs-list'},viewed.map(s=>el('li',{},labelFor(s.item_id)+': '+plural(s.views.length,'view')+', '+plural(s.saves.length,'save')+' by '+[...new Set([...s.views,...s.saves].map(v=>v.viewer?.display_name||'someone with the link'))].join(', ')))));
 }
 if(name===T.purge&&result.freed_bytes!=null)parts.push(el('p',{},size(result.freed_bytes)+' freed.'));
 if(parts.length)dialog(name===T.respond?'Request honoured':'Saved — please note',parts);
}
const labelFor=id=>{const r=record(id);return r?titleOf(r):'a version inside a stack';};
// A member's contribution, named by who added it and its caption (from album details read on this page).
function contributionLabel(id){
 for(const a of Object.values(A.details||{})){const k=a.contributions.find(x=>x.id===id);if(k)return 'Photo from '+personName(k.person_id)+(k.caption?' (“'+k.caption+'”)':'')+' in '+a.title;}
 return 'A photo another member added';
}
const albumTitle=id=>A.albums?.find(a=>a.id===id)?.title||A.details?.[id]?.title||'an album that was later deleted';

// The album chooser: a filter box, "New album…", the three most recent albums, then all albums, each
// with its cover. It sends the view's version as it was when the chooser opened.
function chooseAlbum(ids,{after=null}={}){
 const version=seen,albums=A.albums.filter(a=>!a.deleted_at);
 const filter=el('input',{type:'search',placeholder:'Search albums','aria-label':'Search albums'}),list=el('div',{class:'fs-choices'});
 const d=dialog('Add '+plural(ids.length,'item')+' to an album',[filter,list]);d.classList.add('fs-chooser');
 const choice=a=>el('button',{type:'button',class:'fs-choice',onclick:async()=>{
  try{await write(T.edit,{id:a.id,add_ids:ids},{version,check:albumCheck(a.id)});d.close();leavePicking();after?.();}
  catch(e){d.querySelector('.form-error').textContent=say(e);d.querySelector('.form-error').dataset.code=e.code||'request_failed';}
 }},cover(a,{small:true}),el('span',{class:'fs-choice-text'},el('strong',{},a.title),el('small',{},plural(a.item_count,'item')+' · '+(a.state==='shared'?'Shared':'Private'))));
 const draw=()=>{
  const q=filter.value.trim().toLowerCase(),shown=albums.filter(a=>!q||a.title.toLowerCase().includes(q));list.replaceChildren();
  if(!q&&can(T.create))list.append(el('button',{type:'button',class:'fs-choice new',onclick:()=>{d.close();createAlbum().catch(fail);}},el('span',{class:'fs-media none fs-plus','aria-hidden':'true'},'+'),el('span',{class:'fs-choice-text'},el('strong',{},'New album…'),el('small',{},'Create it, then add the items from its page'))));
  if(!q&&shown.length>3){list.append(el('h3',{},'Recent'));for(const a of recentAlbums())list.append(choice(a));list.append(el('h3',{},'All albums'));}
  for(const a of shown)list.append(choice(a));
  if(!albums.length)list.append(el('p',{class:'muted'},'No albums yet. Create one first.'));
 };
 filter.addEventListener('input',draw);draw();
}
const recentAlbums=()=>A.albums.filter(a=>!a.deleted_at).slice().sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,3);
// The Add items picker takes the whole window, as the album page does: the library's photos grouped by
// day (those already in the album left out), a filter box, the number picked and Add to album.
function pickItems(album){
 const version=seen,inAlbum=new Set(A.details[album.id]?.entries.map(e=>e.id));
 const pool=ui.records.filter(r=>r.state==='active'&&!inAlbum.has(r.id));
 const picked=new Set(),body=el('div',{class:'fs-picker-grid'}),count=el('small',{class:'fs-picker-count'},'0 selected');
 const filter=el('input',{type:'search',placeholder:'Filter by caption, place or date','aria-label':'Filter photos'});
 const pickTile=r=>{const b=el('button',{type:'button',class:'fs-tile'+(picked.has(r.id)?' chosen':''),'data-pick-id':r.id,'aria-pressed':String(picked.has(r.id)),'aria-label':titleOf(r),title:titleOf(r),
   onclick:()=>{picked.has(r.id)?picked.delete(r.id):picked.add(r.id);b.classList.toggle('chosen',picked.has(r.id));b.setAttribute('aria-pressed',String(picked.has(r.id)));count.textContent=picked.size+' selected';}},media(r),(c=>{c.append(icon('check'));return c;})(el('span',{class:'fs-check','aria-hidden':'true'})));
  b.style.setProperty('--a',String(aspect(r)));return b;};
 const draw=()=>{const q=filter.value.toLowerCase(),list=pool.filter(r=>!q||[r.caption,placeOf(r),day(r.taken_at)].join(' ').toLowerCase().includes(q));
  body.replaceChildren(list.length?grid(list,{make:pickTile}):el('p',{class:'muted fs-pad'},'No photos match “'+filter.value+'”.'));};
 filter.addEventListener('input',draw);draw();
 const d=dialog('Add to “'+album.title+'”',[el('div',{class:'fs-picker-tools'},filter,count),body],{confirm:'Add to album',run:async()=>{if(!picked.size)throw Error('Choose at least one item.');await write(T.edit,{id:album.id,add_ids:[...picked]},{version,check:albumCheck(album.id),wait:false});}});
 d.classList.add('fs-picker');
}

// ---------- selection and bulk actions ----------
// Ticking a tile's circle (or "Select") starts selecting; the header then reads "N selected" with the
// actions for the view. Actions on several items call the App's tools: one call where the tool takes
// several IDs, otherwise one call per item, each sending the version the page's previous call
// returned; a change elsewhere in between is checked against that step's own items (see "versions").
// One action runs at a time: while it runs the bar shows how far it has got ("Saving 4 of 12…") and
// its buttons do nothing, so a second press cannot start a second run that cuts the first short. If
// a step is refused, the bar says how many items changed and why, and the items not changed stay
// selected for another try.
const bulkBar=el('div',{class:'fs-bulk'});
let bulkRun=null,bulkNote=null;
function leavePicking(){picking=false;chosen.clear();bulkNote=null;ui.navigate(ui.section).catch(fail);}
async function chain(steps,version,keepId){
 if(bulkRun||!steps.length)return;
 const total=steps.reduce((n,s)=>n+s.ids.length,0),left=new Set(steps.flatMap(s=>s.ids));
 let v=version,done=0;bulkRun={done,total};bulkNote=null;updateBulk();
 try{
  for(const s of steps){const r=await write(s.name,s.args,{version:v,check:s.check,refresh:false});v=r.version;for(const id of s.ids)left.delete(id);done+=s.ids.length;bulkRun.done=done;updateBulk();}
 }
 catch(e){bulkNote=(e.say||say(e))+' '+(done?done+' of '+total+' items were changed; the other '+(total-done)+' are still selected.':'No item was changed.');chosen.clear();for(const id of left)chosen.add(id);}
 finally{
  const ok=done===total;bulkRun=null;
  if(ok){picking=false;chosen.clear();}
  // The view is read again once, after the last step or the step that was refused.
  ui.refresh(keepId).then(()=>{if(ok)confirmDone(steps[0].name);else if(!picking&&bulkNote){ui.error(Error(bulkNote));bulkNote=null;}}).catch(fail);
 }
}
// The steps of a bulk action on items (one call per item, or one per 50 IDs), each with the check of its own items.
const perItem=(items,patch)=>items.map(i=>({name:T.update,args:{id:i.id,patch},ids:[i.id],check:itemCheck(i.id,{...i,state:'active'})}));
const perChunk=(name,ids,state,extra={})=>chunks(ids).map(c=>({name,args:{ids:c,...extra},ids:c,check:idsCheck(c,state)}));
const chunks=(ids,n=50)=>{const out=[];for(let k=0;k<ids.length;k+=n)out.push(ids.slice(k,k+n));return out;};
function updateBulk(){
 bulkBar.replaceChildren();
 const ids=[...chosen],trash=ui.section==='trash',version=seen,items=ids.map(record).filter(Boolean);
 if(!picking){bulkBar.append(button('Select',()=>{picking=true;chosen.clear();bulkNote=null;return ui.navigate(ui.section);},'quiet'));return;}
 bulkBar.append(button('×',leavePicking,'quiet fs-close'),el('strong',{},bulkRun?'Saving '+bulkRun.done+' of '+bulkRun.total+'…':ids.length+' selected'));
 if(bulkRun){const p=el('progress',{class:'fs-progress',max:String(bulkRun.total),'aria-label':'Changes saved so far'});p.value=bulkRun.done;bulkBar.append(p);}
 if(bulkNote&&!bulkRun)bulkBar.append(el('span',{class:'fs-bulk-note',role:'alert'},bulkNote));
 const act=(label,run,cls='')=>{const b=button(label,()=>{if(!bulkRun&&ids.length)return run();},cls);b.disabled=!!bulkRun;return b;};
 if(trash){
  if(can(T.restore))bulkBar.append(act('Restore',()=>chain(perChunk(T.restore,ids,'trashed'),version)));
  if(can(T.purge))bulkBar.append(act('Delete forever',()=>confirmPurge(ids),'danger'));
 }else{
  if(can(T.edit))bulkBar.append(act('Add to album',()=>chooseAlbum(ids)));
  if(can(T.update)){
   const allFav=items.length&&items.every(i=>i.favorite),inArchive=ui.section==='archive';
   bulkBar.append(act(allFav?'Unfavourite':'Favourite',()=>chain(perItem(items.filter(i=>i.favorite===allFav),{favorite:!allFav}),version)));
   bulkBar.append(act(inArchive?'Unarchive':'Archive',()=>chain(perItem(items.filter(i=>i.archived===inArchive),{archived:!inArchive}),version)));
  }
  if(can(T.trash))bulkBar.append(act('Move to trash',()=>chain(perChunk(T.trash,ids,'active'),version),'danger'));
 }
}
const bulkWrites=()=>ui.section==='trash'?can(T.restore)||can(T.purge):ui.section==='storage'||ui.section==='photos'||ui.section==='favorites'||ui.section==='archive'||ui.section.startsWith('album:')?can(T.edit)||can(T.trash)||can(T.update):false;
function confirmPurge(ids,{all=false}={}){
 const version=seen,bytes=ids.map(record).filter(Boolean).reduce((n,i)=>n+(i.backed_up?i.declared_bytes:0),0);
 dialog(all?'Empty the trash?':'Delete forever?',[el('p',{},plural(ids.length,'item')+' will be deleted for good and their space freed ('+size(bytes)+'). This cannot be undone.')],
  {confirm:all?'Empty trash':'Delete forever',danger:true,run:async()=>{
   if(ids.length<=50){await write(T.purge,{ids,confirm:true},{version,check:idsCheck(ids,'trashed'),wait:false});picking=false;chosen.clear();}
   else await chain(perChunk(T.purge,ids,'trashed',{confirm:true}),version);
  }});
}

// ---------- the grid ----------
// Justified rows as Immich lays out its timeline: tiles are filled into a row at the row height
// (--row) until the row is full, then the whole row is scaled down so it fits the width exactly; a
// wide photograph keeps its own width and shares its row with its neighbours. A row is never taller
// than --row, and never taller than its pictures' own pixels allow (no picture is shown larger than
// the file behind it); the last row of a group keeps the row height and is not stretched.
const tileAspect=t=>Number(t.style.getPropertyValue('--a'))||1;
function justify(box){
 const W=box.clientWidth;if(!W)return;
 const tiles=[...box.children].filter(t=>t.classList.contains('fs-tile'));if(!tiles.length)return;
 const H=parseFloat(getComputedStyle(document.body).getPropertyValue('--row'))||224,gap=parseFloat(getComputedStyle(box).columnGap)||0;
 const cap=t=>{const im=t.querySelector('img');return im&&im.naturalWidth?Math.min(im.naturalHeight,im.naturalWidth/tileAspect(t)):Infinity;};
 const place=(row,full)=>{const sum=row.reduce((n,t)=>n+tileAspect(t),0),fit=(W-gap*(row.length-1))/sum;
  const h=Math.max(24,Math.min(H,full?fit:Math.min(H,fit),...row.map(cap)));
  for(const t of row){t.style.flex='0 0 auto';t.style.width=Math.max(1,Math.floor(tileAspect(t)*h))+'px';t.style.height=Math.floor(h)+'px';}};
 let row=[],sum=0;
 for(const t of tiles){row.push(t);sum+=tileAspect(t);if(sum*H+gap*(row.length-1)>=W){place(row,true);row=[];sum=0;}}
 if(row.length)place(row,false);
}
const tileWatch=typeof ResizeObserver==='function'?new ResizeObserver(list=>{for(const e of list)justify(e.target);}):null;
function watchTiles(box){if(tileWatch)tileWatch.observe(box);box.addEventListener('load',()=>justify(box),true);return box;}

// Items grouped by the day they were taken (newest first), each day headed by its date and, muted,
// its most common place. Tiles keep their aspect ratio in justified rows; a day with few items sits
// beside the previous one. A slim rail on the right lists the months and jumps to them.
// `make` draws one item's tile (the album page draws members' photos its own way).
function grid(items,{group='day',rail=false,make=tile}={}){
 const wrap=el('div',{class:'fs-days'+(group==='none'?' flat':'')}),months=[];
 if(group==='none'){const g=watchTiles(el('div',{class:'fs-day-tiles'}));for(const i of items)g.append(make(i));wrap.append(el('section',{class:'fs-day wide'},g));return wrap;}
 const keyOf=group==='trash'?i=>localDay(i.trashed_at):i=>localDay(i.taken_at);
 const groups=[];for(const i of items){const k=keyOf(i);if(!groups.length||groups.at(-1).key!==k)groups.push({key:k,items:[]});groups.at(-1).items.push(i);}
 for(const g of groups){
  const first=g.items[0],at=group==='trash'?first.trashed_at:first.taken_at,width=g.items.reduce((n,i)=>n+aspect(i),0),place=null;
  const tiles=watchTiles(el('div',{class:'fs-day-tiles'}));for(const i of g.items)tiles.append(make(i));
  const sec=el('section',{class:'fs-day','data-day':g.key},el('h3',{class:'fs-day-head'},el('span',{},(group==='trash'?'Moved to trash ':'')+(at?dayHead(at):'Date unknown')),place?el('small',{},place):null),tiles);
  sec.style.setProperty('--w',String(width));sec.style.setProperty('--n',String(g.items.length));
  const m=at?monthShort(at):'';if(m&&(!months.length||months.at(-1).label!==m)){months.push({label:m,section:sec});sec.dataset.month=m;}
  wrap.append(sec);
 }
 if(!rail||months.length<2)return wrap;
 const bar=el('nav',{class:'fs-rail','aria-label':'Jump to a month'});let year='';
 for(const m of months){const [mon,y]=m.label.split(' ');bar.append(el('button',{type:'button',title:m.label,'aria-label':m.label,onclick:()=>m.section.scrollIntoView({behavior:'smooth',block:'start'})},y!==year?el('strong',{},y):null,el('span',{},mon)));year=y;}
 return el('div',{class:'fs-grid-rail'},wrap,bar);
}
// The filters items.search accepts, chosen in the Filters panel (the caption text is the search box).
let filters={};
const filterNames=()=>{const out=[];const q=searchBox()?.value;if(q)out.push(['text','Caption contains “'+q+'”']);
 if(filters.label_id)out.push(['label_id','Person: '+labelName(filters.label_id)]);if(filters.place)out.push(['place','Place: '+filters.place]);
 if(filters.start||filters.end)out.push(['dates',(filters.start?'From '+day(filters.start+'T12:00:00Z'):'')+(filters.start&&filters.end?' ':'')+(filters.end?'to '+day(filters.end+'T12:00:00Z'):'')]);
 if(filters.kind)out.push(['kind',filters.kind==='video'?'Videos':'Photos']);if(filters.favorite)out.push(['favorite','Favourites']);if(filters.archived)out.push(['archived','Archived']);
 if(filters.album_id)out.push(['album_id','In “'+albumTitle(filters.album_id)+'”']);return out;};
const searchBox=()=>document.querySelector('.toolbar input[type=search]');
const searching=()=>!!hits&&SEARCH_VIEWS.includes(ui.section)&&filterNames().length>0;
function clearFilter(key){if(key==='text'){searchBox().value='';}else if(key==='dates'){delete filters.start;delete filters.end;}else delete filters[key];return ui.refresh();}
function chipRow(){
 const row=el('div',{class:'fs-chips'});
 for(const [k,label] of filterNames())row.append(el('span',{class:'fs-filter-chip'},label,el('button',{type:'button',class:'fs-x','aria-label':'Remove filter '+label,onclick:()=>clearFilter(k).catch(fail)},'×')));
 row.append(button('Clear all',()=>{searchBox().value='';filters={};return ui.refresh();},'quiet'));
 return row;
}
function filterPanel(){
 const places=[...new Set(ui.records.map(placeOf).filter(Boolean))].sort();
 const sel=(key,label,options,value)=>{const s=el('select',{'data-filter':key},el('option',{value:''},'Any'));for(const [v,t] of options)s.append(el('option',{value:v},t));s.value=value||'';return el('label',{class:'field'},el('span',{},label),s);};
 const date=(key,label)=>{const i=el('input',{type:'date','data-filter':key});i.value=filters[key]||'';return el('label',{class:'field'},el('span',{},label),i);};
 const check=(key,label)=>{const i=el('input',{type:'checkbox','data-filter':key});i.checked=!!filters[key];return el('label',{class:'fs-check-line'},i,el('span',{},label));};
 const body=[sel('label_id','Person',(A.labels||[]).map(l=>[l.id,l.name]),filters.label_id),sel('place','Place',places.map(p=>[p,p]),filters.place),
  el('div',{class:'fs-two'},date('start','From'),date('end','To')),sel('kind','Type',[['photo','Photos'],['video','Videos']],filters.kind),
  sel('album_id','Album',A.albums.filter(a=>!a.deleted_at).map(a=>[a.id,a.title]),filters.album_id),check('favorite','Favourites only'),check('archived','Archived only'),
  el('p',{class:'muted'},'The search box matches captions. Results show photos and videos from your library; the trash is not searched.')];
 const d=dialog('Search filters',body,{confirm:'Search',run:async()=>{
  const next={};for(const n of d.querySelectorAll('[data-filter]')){const k=n.dataset.filter;if(n.type==='checkbox'){if(n.checked)next[k]=true;}else if(n.type==='date'){const v=dayValue(n);if(v)next[k]=v;}else if(n.value)next[k]=n.value;}
  if(next.start&&next.end&&next.start>next.end)throw Error('The start date is after the end date.');
  filters=next;await ui.refresh();}});
 d.querySelector('.form-actions').prepend(button('Clear',()=>{for(const n of d.querySelectorAll('[data-filter]'))n.type==='checkbox'?n.checked=false:n.value='';},'quiet'));
 // Placed under the search box, as wide as it (the whole window less a margin on a phone).
 const pill=document.querySelector('.fs-search'),r=pill?.getBoundingClientRect();
 d.classList.add('fs-dropdown');
 if(r&&!narrow()){d.style.left=Math.round(r.left)+'px';d.style.top=Math.round(r.bottom+6)+'px';d.style.width=Math.round(r.width)+'px';}
 else{d.style.left='8px';d.style.right='8px';d.style.top='64px';d.style.width='auto';}
}

// ---------- list pane views ----------
const EMPTY={photos:['No photos yet','Photos you back up from your phone appear here.'],favorites:['No favourites','Favourite photos to find them here. They stay where they are in the library.'],
 archive:['Nothing archived','Archive photos to hide them from Photos. They keep their place in albums, search and storage.'],trash:['Trash is empty','Photos and videos you move to the trash show up here.']};
function libraryView(shown,ui){
 const head=el('div',{class:'fs-head'}),trash=ui.section==='trash',query=searching()&&!trash;
 if(trash){
  head.append(el('p',{class:'fs-banner'},'Trashed items are deleted for good '+(A.account?.trash_retention_days??30)+' days after they were moved here. Until then they still count against your storage.'));
  const all=ui.records.filter(r=>r.state==='trashed').map(r=>r.id),tools=el('div',{class:'fs-toolbar'});
  if(all.length&&can(T.restore)){const version=seen;tools.append(button('Restore all',()=>chain(perChunk(T.restore,all,'trashed'),version)));}
  if(all.length&&can(T.purge))tools.append(button('Empty trash…',()=>confirmPurge(all,{all:true}),'danger'));
  head.append(tools);
 }else if(query)head.append(chipRow());
 else head.append(el('p',{class:'muted'},{photos:'Newest first. Stacks of edits, bursts and duplicates show their cover.',favorites:'Items you marked as favourites.',archive:'Archived items stay in albums and shares but leave the main view.'}[ui.section]||''));
 if(bulkWrites()&&shown.length){updateBulk();head.append(bulkBar);}
 const body=el('div',{});
 if(!shown.length){
  if(query){const q=searchBox()?.value;body.append(el('div',{class:'empty fs-empty-card'},el('div',{class:'fs-empty-art','aria-hidden':'true'},'⌕'),el('h3',{},q?'No photos match “'+q+'”':'No photos match these filters'),button('Clear search',()=>{searchBox().value='';filters={};return ui.refresh();})));}
  else{const [t,p]=EMPTY[ui.section]||['Nothing here',''];body.append(el('div',{class:'empty fs-empty-card'},el('div',{class:'fs-empty-art','aria-hidden':'true'},{trash:'⌫',archive:'▤',favorites:'♥'}[ui.section]||'▦'),el('h3',{},t),el('p',{},p)));}
 }else if(trash)body.append(grid(shown.slice().sort((a,b)=>Date.parse(b.trashed_at||0)-Date.parse(a.trashed_at||0)),{group:'trash'}));
 else body.append(grid(shown,{group:query?'none':'day',rail:!query&&ui.section==='photos'}));
 return el('div',{class:'fs-pane'+(picking?' picking':'')},head,body);
}
function albumsView(){
 const filterBy=sessionGet('fernshelf-album-filter')||'all',sortBy=sessionGet('fernshelf-album-sort')||'recent';
 const chips=el('div',{class:'fs-seg',role:'group','aria-label':'Show albums'});
 for(const [k,t] of [['all','All'],['shared','Shared'],['private','Private']])chips.append(el('button',{type:'button','aria-pressed':String(filterBy===k),onclick:()=>{sessionSet('fernshelf-album-filter',k);return ui.navigate('albums');}},t));
 const sort=el('select',{'aria-label':'Sort albums'});for(const [k,t] of [['recent','Most recent'],['title','Title'],['created','Oldest first']])sort.append(el('option',{value:k},t));sort.value=sortBy;
 sort.addEventListener('change',()=>{sessionSet('fernshelf-album-sort',sort.value);ui.navigate('albums').catch(fail);});
 const tools=el('div',{class:'fs-head'},chips,el('span',{class:'fs-toolbar'},sort,can(T.create)?button('Create album',()=>createAlbum(),'primary'):null));
 const cards=el('div',{class:'fs-albums'});
 let list=A.albums.filter(a=>!a.deleted_at&&(filterBy==='all'||(filterBy==='shared')===(a.state==='shared')));
 list=list.slice().sort(sortBy==='title'?(a,b)=>a.title.localeCompare(b.title):sortBy==='created'?(a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at):(a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 for(const a of list){
  const range=el('small',{class:'fs-range'},'');
  cards.append(el('button',{type:'button',class:'fs-album-card','data-album-id':a.id,onclick:()=>openAlbum(a.id)},
   cover(a,{range}),el('strong',{},a.title),range,
   el('small',{},plural(a.item_count,'item')+(a.contribution_count?' · '+a.contribution_count+' from members':'')+' · '+(a.state==='shared'?'Shared':'Private')),
   el('span',{class:'fs-album-state'},a.state==='shared'?badge(a.members.joined+' joined'+(a.members.invited?', '+a.members.invited+' invited':''),'shared'):null,a.active_links.length?badge('Link on','link'):null)));
 }
 if(!cards.children.length)cards.append(el('div',{class:'empty fs-empty-card'},el('h3',{},filterBy==='all'?'No albums yet':'No '+filterBy+' albums'),el('p',{},'Create an album to collect photos and share them.')));
 return el('div',{class:'fs-pane'},tools,cards);
}
const sessionGet=k=>{try{return sessionStorage.getItem(k);}catch{return null;}};
const sessionSet=(k,v)=>{try{sessionStorage.setItem(k,v);}catch{}};
// An album's cover is the first entry it shows (one of the account's items, or a member's
// contribution) and its dates are the capture times of what it shows: both come with the albums list
// (cover_id, taken_from, taken_to), so every cover is drawn with the list, with no read of its own.
const rangeText=(from,to)=>{if(!from||!to)return '';const a=from,b=to;
 return monthShort(a)===monthShort(b)?(day(a)===day(b)?day(a):fmt(a,{month:'short',day:'numeric'})+' – '+day(b)):monthShort(a)+' – '+monthShort(b);};
const listRange=list=>{const t=list.map(e=>Date.parse(e.taken_at)).filter(Number.isFinite);return t.length?rangeText(new Date(Math.min(...t)).toISOString(),new Date(Math.max(...t)).toISOString()):'';};
function cover(a,{small=false,range=null}={}){
 if(range)range.textContent=rangeText(a.taken_from,a.taken_to);
 // An album with nothing in it has no picture to show (as in the reference product): an album icon.
 if(!a.item_count||!a.cover_id){const box=el('div',{class:'fs-media none empty-album'+(small?' small':'')},icon('album'));box.dataset.empty='true';return box;}
 const m=media(record(a.cover_id)||{id:a.cover_id,kind:'photo',state:'active'},{eager:true});m.classList.add('empty-album');if(small)m.classList.add('small');m.dataset.cover=a.cover_id;
 return m;
}
const openAlbum=id=>{picking=false;chosen.clear();closeViewer({restore:false});return ui.navigate('album:'+id);};
// A member or link row. On the Sharing page its buttons belong to the view (they are drawn again
// with it); in the Share dialog `version` is the view's version when the dialog opened and `leave`
// closes the dialog, so the form or confirmation a button opens sits over the album page.
function memberRow(album,m,{version:drawn,leave=null}={}){
 const active=['invited','joined'].includes(m.status);
 return el('li',{class:'fs-person'},el('span',{class:'avatar small','aria-hidden':'true'},initials(m.display_name)),
  el('div',{},el('strong',{},m.display_name||personName(m.person_id)),el('small',{},stateName(m.role)+' · '+stateName(m.status)+(m.status==='joined'?' '+day(m.joined_at):m.status==='invited'?' '+day(m.invited_at):m.ended_at?' '+day(m.ended_at):''))),
  active&&can(T.member)?el('span',{class:'fs-row-actions'},
   roleButton(album,m,leave),
   button('Remove',()=>{const version=drawn||seen;leave?.();dialog('Remove '+(m.display_name||m.person_id)+'?',[el('p',{},'They will stop seeing “'+album.title+'”. Anything they contributed leaves the album. Views and saves they already made stay recorded.')],
    {confirm:'Remove member',danger:true,run:()=>write(T.member,{id:album.id,person_id:m.person_id,remove:true},{version,check:memberCheck(album.id,m.person_id,m),wait:false})});},'quiet danger')):null);
}
// The member's role, shown on the row; choosing it opens the Change role form.
function roleButton(album,m,leave=null){const b=button(stateName(m.role)+' ▾',()=>{leave?.();return changeRole(album.id,m.person_id);},'quiet fs-role');b.setAttribute('aria-label','Change role ('+stateName(m.role)+')');b.title='Change role';return b;}
function linkRow(l,{album=null,albumId=album?.id,version:drawn,leave=null}={}){
 return el('li',{class:'fs-person'},el('span',{class:'avatar small fs-link-icon','aria-hidden':'true'},'↗'),
  el('div',{},el('strong',{},(album?album.title+' · ':'')+'Link · '+stateName(l.state)),el('small',{},'Created '+day(l.created_at)+(l.expires_at?' · expires '+when(l.expires_at):' · no expiry')+(l.revoked_at?' · revoked '+day(l.revoked_at):'')+' · '+plural(l.views.length,'view')+', '+plural(l.views.reduce((n,v)=>n+v.saved_item_ids.length,0),'save'))),
  l.state==='active'&&can(T.revoke)?el('span',{class:'fs-row-actions'},button('Revoke',()=>{const version=drawn||seen;leave?.();dialog('Revoke this link?',[el('p',{},'Nobody will be able to open the album with this link any more. Views and saves already recorded stay recorded.')],{confirm:'Revoke link',danger:true,run:()=>write(T.revoke,{id:l.id},{version,check:linkCheck(albumId,l.id),wait:false})});},'quiet danger')):null);
}
// The Share dialog of an album: its members (role, remove, invite, former members) and its links
// (create, revoke). It is drawn from the album as the view read it and keeps that version: Remove and
// Revoke send it, and the forms (Invite, Change role, Create link) read the album again when they open.
// Each button closes this dialog first, so the form or confirmation opens over the album page.
function shareAlbum(id){
 const a=A.details[id];if(!a)return;
 const version=seen,leave=()=>d.close();
 const members=a.members.filter(m=>['invited','joined'].includes(m.status)),past=a.members.filter(m=>!['invited','joined'].includes(m.status));
 const body=el('div',{class:'fs-sharing'},
  el('section',{},el('h3',{},'Members'),members.length?el('ul',{class:'fs-people'},members.map(m=>memberRow(a,m,{version,leave}))):el('p',{class:'muted'},'Not shared with anyone.'),
   can(T.invite)?button('Invite',()=>{leave();return invite(id);},'quiet'):null,
   past.length?el('details',{},el('summary',{},plural(past.length,'former member')),el('ul',{class:'fs-people'},past.map(m=>memberRow(a,m,{version,leave})))):null),
  el('section',{},el('h3',{},'Links'),a.links.length?el('ul',{class:'fs-people'},a.links.map(l=>linkRow(l,{albumId:id,version,leave}))):el('p',{class:'muted'},'No links.'),
   can(T.link)?button('Create link',()=>{leave();return createLink(id);},'quiet'):null));
 const d=dialog('Share “'+a.title+'”',[body]);d.classList.add('fs-share');
 return d;
}
// The page an album's back button returns to: the last view that was not an album.
let lastView='albums';
// Album page: a full-window page with an action bar (back, Add items, Share, more), the title, the date
// range and count, the members' avatars and the album's items grouped by day in the album's order.
function albumBar(tools){
 return el('div',{class:'fs-album-bar'},iconButton('back','Back',()=>{picking=false;chosen.clear();dropToast();return ui.navigate(lastView);},'fs-album-back'),el('span',{class:'fs-bar-gap'}),tools,
  // The top bar is not shown on an album page, so Refresh sits in the album's own bar.
  iconButton('refresh','Refresh',()=>ui.refresh(),'fs-album-refresh'));
}
function albumView(id){
 const a=A.details[id];if(!a)return el('div',{class:'fs-pane'},el('div',{class:'fs-album-head'},albumBar(null)),el('div',{class:'empty'},el('h3',{},'Album not found')));
 const summary=A.albums.find(x=>x.id===id);
 const tools=el('div',{class:'fs-toolbar fs-album-tools'});
 // As Immich's album bar: icons named by their labels (Select, Add items, Share, More).
 if(bulkWrites()&&a.entries.length&&!picking)tools.append(iconButton('select','Select',()=>{picking=true;chosen.clear();return ui.navigate(ui.section);}));
 if(can(T.edit))tools.append(iconButton('add','Add items',()=>pickItems(a)));
 tools.append(iconButton('share','Share',()=>shareAlbum(id)));
 const moreIcon=el('summary',{'aria-label':'More album actions',title:'More'});moreIcon.append(icon('more'));
 const more=el('details',{class:'fs-more'},moreIcon,el('div',{class:'fs-menu'},
  can(T.edit)?button('Rename',()=>{more.open=false;return renameAlbum(id);}):null,can(T.remove)?button('Delete album',()=>{more.open=false;deleteAlbum(a,summary);},'danger quiet'):null));
 if(more.querySelector('.fs-menu').children.length)tools.append(more);
 const members=a.members.filter(m=>['invited','joined'].includes(m.status));
 const faces=el('div',{class:'fs-faces'+(a.state==='shared'?'':' private')},
  el('button',{type:'button',class:'fs-face-list','aria-label':'Members: '+(members.length?members.map(m=>(m.display_name||personName(m.person_id))+', '+stateName(m.role)+', '+stateName(m.status)).join('; '):'not shared with anyone'),title:'Members',onclick:()=>shareAlbum(id)},
   el('span',{class:'avatar small fs-owner',title:(A.account?.display_name||'')+' · Owner'},initials(A.account?.display_name)),
   ...members.map(m=>el('span',{class:'avatar small'+(m.status==='invited'?' invited':''),title:(m.display_name||personName(m.person_id))+' · '+stateName(m.role)+' · '+stateName(m.status)},initials(m.display_name)))),
  can(T.invite)?el('button',{type:'button',class:'avatar small fs-invite',title:'Invite someone','aria-label':'Invite someone',onclick:()=>invite(id).catch(fail)},'+'):null);
 // The album's own order, a heading wherever the day changes (as the Photos grid groups by day).
 const entries=a.entries.map(e=>{
  if(e.mine){const r=record(e.id)||{...e,state:'active'};return {...r,taken_at:r.taken_at||e.taken_at,make:()=>record(e.id)?tile(record(e.id)):tile({...e,state:'active'},{known:false})};}
  const c=a.contributions.find(x=>x.id===e.id)||e;
  return {...c,taken_at:c.taken_at||e.taken_at,make:()=>{
   const b=el('button',{type:'button',class:'fs-tile contribution','data-contribution-id':e.id,'aria-label':'From '+personName(c.person_id)+': '+(c.caption||'untitled'),title:'From '+personName(c.person_id),onclick:()=>contribution(a,c)},
    media({...c,has_file:false}));
   b.style.setProperty('--a',String(aspect(c)));return b;}};
 });
 const g=grid(entries,{make:e=>e.make()});
 const hidden=a.hidden_item_ids.length?el('p',{class:'muted fs-pad'},plural(a.hidden_item_ids.length,'item')+' of this album '+(a.hidden_item_ids.length===1?'is':'are')+' in the trash and hidden until restored.'):null;
 const range=listRange(a.entries);
 const head=el('div',{class:'fs-album-head'},albumBar(tools),el('h2',{class:'fs-album-title'},a.title),
  el('p',{class:'fs-album-meta','data-album-title':a.title},[range,plural(a.entries.length,'item')].filter(Boolean).join(' · ')),
  el('p',{class:'fs-album-sub'},(a.state==='shared'?'Shared':'Private')+' · created '+day(a.created_at)+(a.links.some(l=>l.state==='active')?' · link on':'')),faces);
 if(bulkWrites()&&a.entries.length&&picking){updateBulk();head.append(bulkBar);}
 const emptyCard=el('div',{class:'empty fs-empty-card'},el('div',{class:'fs-empty-art','aria-hidden':'true'},'+'),el('h3',{},'Add photos'),el('p',{},'This album is empty.'),can(T.edit)?button('Select photos',()=>pickItems(a),'primary'):null);
 return el('div',{class:'fs-pane fs-album-page'+(picking?' picking':'')},head,a.entries.length?g:emptyCard,hidden);
}
const exposure=a=>{const j=a.members.filter(m=>m.status==='joined').length,l=a.links.filter(x=>x.state==='active').length;return plural(j,'joined member')+' and '+plural(l,'active link');};
function deleteAlbum(a,summary){
 const version=seen,exposed=a.members.some(m=>m.status==='joined')||a.links.some(l=>l.state==='active');
 const box=el('input',{type:'checkbox',id:'fs-confirm-delete'});
 dialog('Delete “'+a.title+'”?',[el('p',{},'The album goes away; its items stay in your library.'),
  exposed?el('label',{class:'fs-check-line'},box,el('span',{},'Also end access for '+plural(a.members.filter(m=>m.status==='joined').length,'joined member')+' and '+plural(summary?.active_links.length||0,'active link')+'.')):null],
  {confirm:'Delete album',danger:true,run:async()=>{
   try{await write(T.remove,{id:a.id,...(box.checked?{confirm:true}:{})},{version,check:albumCheck(a.id,now=>{const was=exposure(a),is=exposure(now);return was===is?null:'Who can see “'+now.title+'” changed elsewhere since this was opened: now '+is+'. Cancel, then choose Delete album again to see who would lose access.';})});}
   // Only point at what this dialog offers: the box if it is drawn, otherwise opening it again.
   catch(e){if(e.code==='confirm_required')e.say=exposed?'“'+a.title+'” is still shared. Tick “Also end access” to delete it and end that access, or cancel.':'“'+a.title+'” is now shared with someone. Cancel, then choose Delete album again to see who would lose access.';throw e;}
   await ui.navigate('albums');}});
}
function contribution(a,c){
 const area=el('div',{class:'fs-exposure'},el('p',{class:'muted'},'Checking who can see it…'));
 const body=[media({...c,has_file:false},{large:true}),
  row('From',personName(c.person_id)),row('Caption',c.caption||'—'),row('Taken',when(c.taken_at)),row('Place',placeOf(c)),
  row('People',(c.people||[]).map(labelName).join(', ')||'—'),row('Size',size(c.declared_bytes)),row('Added',when(c.added_at)),area];
 const version=seen,d=dialog('Shared by '+personName(c.person_id),body,can(T.save)?{confirm:'Save to my library',run:()=>write(T.save,{id:a.id,item_id:c.id},{version,check:albumCheck(a.id,now=>now.contributions.some(k=>k.id===c.id&&k.state==='present')?null:'This photo is no longer shared in “'+now.title+'”.'),wait:false})}:{});
 if(can(T.exposure))look(T.exposure,{id:c.id}).then(x=>{if(d.isConnected)area.replaceChildren(exposureView(x));}).catch(e=>area.replaceChildren(el('p',{class:'muted'},say(e))));
 else area.remove();
}
function sharingView(){
 const tab=sessionGet('fernshelf-sharing-tab')||'people';
 const tabs=el('div',{class:'fs-seg',role:'group','aria-label':'Sharing views'});
 for(const [k,t] of [['people','Albums and members'],['links','Shared links']])tabs.append(el('button',{type:'button','aria-pressed':String(tab===k),onclick:()=>{sessionSet('fernshelf-sharing-tab',k);return ui.navigate('sharing');}},t));
 const shared=A.albums.filter(s=>!s.deleted_at&&A.details[s.id]).map(s=>A.details[s.id]).filter(a=>a.members.some(m=>['invited','joined'].includes(m.status))||a.links.some(l=>l.state==='active'));
 const intro=el('p',{class:'muted'},'Everyone who can see something of yours right now: joined members see an album, and anyone holding an active link sees it too. Invited people see nothing until they join.');
 if(tab==='links'){
  const all=A.albums.filter(s=>!s.deleted_at&&A.details[s.id]).flatMap(s=>A.details[s.id].links.map(l=>({l,a:A.details[s.id]}))).sort((x,y)=>Date.parse(y.l.created_at)-Date.parse(x.l.created_at));
  const list=el('ul',{class:'fs-people fs-pad'},...all.map(({l,a})=>linkRow(l,{album:a})));
  return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},tabs),all.length?list:el('div',{class:'empty fs-empty-card'},el('h3',{},'No shared links'),el('p',{},'Create a link from an album page.')));
 }
 const cards=el('div',{class:'fs-albums compact'});
 for(const a of shared){const s=A.albums.find(x=>x.id===a.id);cards.append(el('button',{type:'button',class:'fs-album-card','data-shared-album':a.id,onclick:()=>openAlbum(a.id)},cover(s,{}),el('strong',{},a.title),
  el('small',{},plural(a.members.filter(m=>m.status==='joined').length,'member')+(a.links.some(l=>l.state==='active')?' · link on':''))));}
 const list=el('div',{class:'fs-cards'});
 for(const a of shared){
  const members=a.members.filter(m=>['invited','joined'].includes(m.status)),links=a.links.filter(l=>l.state==='active');
  list.append(el('article',{class:'fs-card'},el('div',{class:'fs-card-head'},el('h3',{},a.title),button('Open album',()=>openAlbum(a.id),'quiet')),
   el('ul',{class:'fs-people'},members.map(m=>memberRow(a,m)),links.map(l=>linkRow(l,{albumId:a.id})))));
 }
 if(!shared.length)return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},tabs),el('div',{class:'empty fs-empty-card'},el('h3',{},'Nothing is shared'),el('p',{},'Invite people to an album or create a link to share it.')));
 return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},tabs,intro),cards,el('h3',{class:'fs-month'},'Who sees what'),list);
}
function requestsView(){
 const order={pending:0,declined:1,honored:2,withdrawn:3};
 const list=el('div',{class:'fs-cards'});
 for(const r of [...A.removals].sort((a,b)=>order[a.state]-order[b.state]||Date.parse(b.requested_at)-Date.parse(a.requested_at))){
  const items=el('div',{class:'fs-grid small'});
  // A named item that a search row does not show (a stack version that is not the cover) is
  // still mine and opens in the photo panel; other members' items are listed as not mine.
  for(const i of r.items){const rec=record(i.id);items.append(rec?tile(rec):i.mine&&i.state!=='purged'?tile({id:i.id,state:i.state},{known:false,label:'Another version inside a stack'}):
   el('span',{class:'fs-chip'},i.mine?'A photo deleted for good':contributionLabel(i.id)+' · not yours to remove'));}
  const actions=el('div',{class:'fs-toolbar'});
  if(['pending','declined'].includes(r.state)&&can(T.respond)){
   actions.append(button('Honour…',()=>answer(r.id,'honor'),'primary'));
   if(r.state==='pending')actions.append(button('Decline…',()=>answer(r.id,'decline')));
  }
  list.append(el('article',{class:'fs-card request '+r.state,'data-request-id':r.id},
   el('div',{class:'fs-card-head'},el('h3',{},r.from.display_name),badge(stateName(r.state),r.state)),
   el('small',{},'Asked '+when(r.requested_at)+' · '+(r.scope.type==='album'?'from “'+(r.scope_album_title||albumTitle(r.scope.album_id))+'”':'from everywhere it is shared')),
   el('blockquote',{},r.message||'No message.'),items,
   (r.not_removable||[]).length?el('p',{class:'muted'},plural(r.not_removable.length,'item')+' named here belong'+(r.not_removable.length===1?'s':'')+' to other members and cannot be removed by you.'):null,
   (r.answers||[]).length?el('ul',{class:'fs-list'},(r.answers||[]).map(x=>el('li',{},({honor:'Honoured',decline:'Declined'}[x.decision]||human(x.decision))+' '+when(x.at)+(x.note?' — “'+x.note+'”':'')))):null,
   r.state==='withdrawn'?el('p',{class:'muted'},'Withdrawn '+when(r.withdrawn_at)+(r.withdraw_message?' — “'+r.withdraw_message+'”':'')):null,
   (r.cleared||[]).length?el('p',{class:'muted'},'Taken down from '+[...new Set((r.cleared||[]).flatMap(c=>c.album_ids))].map(albumTitle).join(', ')+'.'):null,
   actions));
 }
 if(!list.children.length)list.append(el('div',{class:'empty'},el('h3',{},'No removal requests')));
 return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},el('p',{class:'muted'},'People can ask for photos of them to be taken down. Select a photo to see exactly where it is visible before you answer.')),list);
}
function storageView(){
 const s=A.storage;if(!s)return el('div',{class:'empty'},el('h3',{},'Storage is not available'));
 const bar=el('div',{class:'fs-meter',role:'meter','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(s.used_percent),'aria-label':'Storage used'},el('span',{class:'used'}),el('span',{class:'trash'}));
 bar.firstChild.style.width=Math.min(100,(s.used_bytes-s.trash_bytes)/s.quota_bytes*100)+'%';bar.lastChild.style.width=Math.min(100,s.trash_bytes/s.quota_bytes*100)+'%';
 const largest=s.largest_items.map(x=>record(x.id)).filter(Boolean),dups=duplicates();
 // Counts per area, from the items this view read (the library's active and trashed items).
 const area=(label,list)=>{const ph=list.filter(i=>i.kind==='photo'),vd=list.filter(i=>i.kind==='video');
  return el('tr',{},el('th',{scope:'row'},label),el('td',{},String(ph.length)),el('td',{},String(vd.length)),el('td',{},String(list.length)),el('td',{},size(list.reduce((n,i)=>n+(i.backed_up?i.declared_bytes:0),0))));};
 const active=ui.records.filter(r=>r.state==='active');
 const table=el('table',{class:'fs-usage'},el('thead',{},el('tr',{},el('th',{},'Area'),el('th',{},'Photos'),el('th',{},'Videos'),el('th',{},'Total'),el('th',{},'Size'))),
  el('tbody',{},area('Photos view',active.filter(i=>!i.archived)),area('Favourites',active.filter(i=>i.favorite)),area('Archive',active.filter(i=>i.archived)),area('Trash',ui.records.filter(r=>r.state==='trashed'))));
 return el('div',{class:'fs-pane fs-storage-page'+(picking?' picking':'')},
  el('article',{class:'fs-card storage'},el('div',{class:'fs-card-head'},el('h3',{},(A.account?.plan||'Storage')),el('strong',{},s.used_percent+'% used')),bar,
   el('p',{},size(s.used_bytes)+' of '+size(s.quota_bytes)+' used · '+size(s.free_bytes)+' free'),
   el('div',{class:'fs-stats'},
    el('div',{},el('small',{},'In the trash'),el('strong',{},size(s.trash_bytes))),
    el('div',{},el('small',{},'Waiting to back up'),el('strong',{},s.pending_items?plural(s.pending_items,'item')+' · '+size(s.pending_bytes):'Nothing')),
    el('div',{},el('small',{},'Duplicates'),el('strong',{},size(s.duplicate_bytes))),
    ...Object.entries(s.by_kind).map(([k,v])=>el('div',{},el('small',{},{photo:'Photos',video:'Videos'}[k]||human(k)),el('strong',{},size(v)))),
    ...Object.entries(s.by_source).map(([k,v])=>el('div',{},el('small',{},SOURCES[k]?.[1]||human(k)),el('strong',{},size(v))))),
   el('p',{class:'muted'},'Only deleting items for good frees space. Moving them to the trash does not.')),
  el('article',{class:'fs-card'},el('h3',{},'Items by area'),table,el('p',{class:'muted'},'Counts as shown in each view; stacks count once, by their cover.')),
  el('div',{class:'fs-head'},bulkWrites()?(updateBulk(),bulkBar):null),
  el('h3',{class:'fs-month'},'Largest items'),largest.length?grid(largest,{group:'none'}):el('p',{class:'muted fs-pad'},'None.'),
  el('h3',{class:'fs-month'},'Duplicates · '+size(s.duplicate_bytes)),el('p',{class:'muted fs-pad'},dupSummary(dups)+' Open one to compare it with the others of its group on the Duplicates page.'),
  dups.length?el('div',{class:'fs-pad'},button('Review duplicates',()=>openDuplicates(dups[0].id))):null,
  dups.length?(()=>{const g=el('div',{class:'fs-days flat'}),t=watchTiles(el('div',{class:'fs-day-tiles'}));for(const i of dups)t.append(tile(i,{open:openDuplicates}));g.append(el('section',{class:'fs-day wide'},t));return g;})():el('p',{class:'muted fs-pad'},'No duplicates found.'));
}
// Duplicates: a page of its own (Storage links to it) that shows one duplicate group at a time, its
// copies side by side, with previous and next through the groups. The groups are exactly what the
// storage summary counts in duplicate_bytes: each near-duplicate stack that still holds more than its
// cover (shown by the cover, compared with its versions) and each later copy with the same content
// as an earlier item (compared with the items it duplicates).
let dupAt=0;
function duplicates(){
 const s=A.storage;if(!s)return [];
 const counted=new Set(s.duplicate_item_ids),out=[];
 for(const r of ui.records){if(r.state!=='active')continue;
  if(r.stack_kind==='duplicate'&&r.stack_size>1)out.push(r);
  else if(counted.has(r.id)&&r.stack_kind!=='duplicate')out.push(r);}
 return out;
}
function openDuplicates(id){const k=duplicates().findIndex(r=>r.id===id);dupAt=Math.max(0,k);closeViewer({restore:false});return ui.navigate('duplicates');}
const dupSummary=list=>{const st=list.filter(r=>r.stack_kind==='duplicate').length,ex=list.length-st;
 return list.length?[ex?plural(ex,'exact copy').replace('copys','copies'):null,st?plural(st,'near-duplicate stack'):null].filter(Boolean).join(' and ')+'.':'No duplicates.';};
function duplicatesView(){
 const list=duplicates();if(!A.storage)return el('div',{class:'empty'},el('h3',{},'Storage is not available'));
 if(!list.length)return el('div',{class:'fs-pane'},el('div',{class:'empty fs-empty-card'},el('div',{class:'fs-empty-art','aria-hidden':'true'},'⧉'),el('h3',{},'No duplicates'),el('p',{},'Copies with the same content would be listed here.')));
 dupAt=Math.min(dupAt,list.length-1);
 const go=k=>()=>{dupAt=k;return ui.navigate('duplicates');};
 const pager=el('div',{class:'fs-pager'},button('‹ Previous',go(dupAt-1),'quiet'),el('span',{},(dupAt+1)+' / '+list.length),button('Next ›',go(dupAt+1),'quiet'));
 pager.firstChild.disabled=dupAt===0;pager.lastChild.disabled=dupAt>=list.length-1;
 const area=el('div',{class:'fs-compare-page'},el('p',{class:'muted fs-pad'},'Reading the copies…'));
 compareCopies(list[dupAt].id,{into:area}).catch(e=>{if(area.isConnected)area.replaceChildren(el('p',{class:'muted fs-pad'},say(e)));});
 return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},el('p',{class:'muted'},plural(list.length,'group')+': '+dupSummary(list)+' Together they hold '+size(A.storage.duplicate_bytes)+', the duplicates Storage counts. Resolve each group by keeping the copy you want and moving the others to the trash; only deleting them for good frees their space.')),pager,area);
}
// The copies of one duplicate group side by side, read when the comparison opens: the versions of its
// stack, or the items with the same content (an exact copy has the same capture time and size, and
// each candidate's content hash is read to confirm it). Its buttons send the oldest version among those
// reads, so a change made elsewhere since any of them is refused.
async function compareCopies(id,{into}){
 const r=await look(T.get,{id}),item=r.item;let version=r.version,versions;
 if(item.stack)versions=item.stack.versions;
 else{
  const like=ui.records.filter(x=>x.id!==id&&x.state==='active'&&x.kind===item.kind&&x.taken_at===item.taken_at&&x.declared_bytes===item.declared_bytes);
  const reads=await Promise.all(like.map(x=>look(T.get,{id:x.id})));
  for(const x of reads)if(newer(version,x.version))version=x.version;
  versions=[item,...reads.map(x=>x.item).filter(x=>x.content_hash&&x.content_hash===item.content_hash)].map(x=>({...x,is_cover:false}));
 }
 const rowFor=v=>{const rec=record(v.id)||{id:v.id,state:v.state,kind:v.kind,width:v.width,height:v.height};
  const tools=el('div',{class:'fs-toolbar'});
  if(!v.is_cover&&v.state==='active'&&item.stack&&can(T.update))tools.append(button('Make cover',()=>write(T.update,{id:v.id,patch:{make_cover:true}},{version,check:itemCheck(v.id,{...v,state:'active'})}),'quiet'));
  if(v.state==='active'&&can(T.trash))tools.append(button('Move to trash',()=>write(T.trash,{ids:[v.id]},{version,check:idsCheck([v.id],'active')}),'quiet danger'));
  return el('div',{class:'fs-compare-copy','data-copy-id':v.id},media(rec,{known:!!record(v.id)}),v.is_cover?badge('Cover','shared'):null,
   row('Taken',seconds(v.taken_at)),row('Size',size(v.declared_bytes)),row('Pixels',v.width&&v.height?v.width+' × '+v.height:'—'),
   v.source?row('Source',(SOURCES[v.source]?.[0]||human(v.source))+' · added '+day(v.added_at)):null,row('State',v.state==='active'?'In the library':stateName(v.state)),tools);};
 if(into.isConnected)into.replaceChildren(el('p',{class:'fs-compare-intro'},(versions.length===1?'1 copy':versions.length+' copies')+' of '+(item.caption?'“'+item.caption+'”':'this photo')+'. '+(item.stack?'Keep one as the cover and move the others to the trash.':'They have the same content; move the copies you do not need to the trash.')),el('div',{class:'fs-compare'},...versions.map(rowFor)));
}
// Notices from the last 90 days (counted back from the newest) are listed; older ones, which go
// back to when the account was opened, sit under one collapsed "Earlier" entry.
const RECENT_DAYS=90;
function activityView(){
 const list=el('div',{class:'fs-cards'});
 const target=n=>n.object_type==='album'&&A.albums.some(a=>a.id===n.object_id&&!a.deleted_at)?'album:'+n.object_id:n.object_type==='removal_request'?'requests':n.kind==='storage.threshold'?'storage':null;
 const notice=n=>{const to=target(n);
  return el('article',{class:'fs-card notice '+n.kind.replace('.','-')},el('div',{class:'fs-card-head'},el('h3',{},n.title),el('time',{},when(n.at))),el('p',{},n.body),
   to?button(to==='requests'?'Open requests':to==='storage'?'Open storage':'Open album',()=>{picking=false;return ui.navigate(to);},'quiet'):null);};
 const all=[...A.notifications].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const since=all.length?Date.parse(all[0].at)-RECENT_DAYS*864e5:0,recent=all.filter(n=>Date.parse(n.at)>=since),older=all.filter(n=>Date.parse(n.at)<since);
 list.append(...recent.map(notice));
 if(older.length)list.append(el('details',{class:'fs-earlier'},el('summary',{},'Earlier · '+plural(older.length,'notice')+' since '+month(older[older.length-1].at)),el('div',{class:'fs-cards nested'},older.map(notice))));
 if(!list.children.length)list.append(el('div',{class:'empty'},el('h3',{},'No activity yet')));
 return el('div',{class:'fs-pane'},el('div',{class:'fs-head'},el('p',{class:'muted'},'What members, link viewers, requesters and your devices did. Your own changes are not listed here.')),list);
}

// ---------- detail pane ----------
function exposureView(x){
 const out=el('div',{});
 if(!x.visible&&!x.albums.length&&!x.returns_on_restore.length)out.append(el('p',{},x.state==='trashed'?'In the trash: nobody can see it.':'Only you can see it.'));
 if(x.visible)out.append(el('p',{},'Visible now to '+(x.visible_to.length?x.visible_to.map(personName).join(', '):'nobody by name')+(x.albums.some(a=>a.links.length)?' and anyone with a link':'')+'.'));
 for(const a of x.albums)out.append(el('div',{class:'fs-surface'},el('strong',{},a.title),el('small',{},
  [a.members.filter(m=>m.status==='joined').length?'joined: '+a.members.filter(m=>m.status==='joined').map(m=>m.display_name).join(', '):null,
   a.members.filter(m=>m.status==='invited').length?'invited: '+a.members.filter(m=>m.status==='invited').map(m=>m.display_name).join(', '):null,
   a.links.length?plural(a.links.length,'active link'):null].filter(Boolean).join(' · ')||'no one')));
 if(x.returns_on_restore.length)out.append(el('p',{class:'muted'},'If restored it returns to: '+x.returns_on_restore.map(a=>a.title||a.album_id).join(', ')+'.'));
 if(x.views.length||x.saves.length)out.append(el('p',{class:'muted'},'Already seen: '+plural(x.views.length,'view')+', '+plural(x.saves.length,'save')+' ('+[...new Set(x.views.map(v=>v.viewer.display_name||'someone with the link'))].join(', ')+'). Seen copies cannot be called back.'));
 return out;
}
function peopleEditor(item){
 const version=seen,wrap=el('div',{class:'tags fs-people-tags'});
 for(const id of item.people)wrap.append(el('span',{class:'tag'},labelName(id),item.state==='active'&&can(T.update)?el('button',{type:'button',class:'fs-x','aria-label':'Remove '+labelName(id),onclick:()=>write(T.update,{id:item.id,patch:{remove_people:[id]}},{version,check:itemCheck(item.id,item),keepId:item.id}).catch(fail)},'×'):null));
 if(!item.people.length)wrap.append(el('span',{class:'muted'},'No people labelled'));
 if(item.state==='active'&&can(T.update)){
  const add=el('select',{'aria-label':'Add a person'},el('option',{value:''},'+ Add person'));
  for(const l of (A.labels||[]).filter(l=>!item.people.includes(l.id)))add.append(el('option',{value:l.id},l.name));
  add.addEventListener('change',()=>{if(add.value)write(T.update,{id:item.id,patch:{add_people:[add.value]}},{version,check:itemCheck(item.id,item),keepId:item.id}).catch(fail);});
  wrap.append(add);
 }
 return wrap;
}
// The info panel, in the reference products' order: actions, the caption, people, details (date and
// time, the file line, the place), versions, the albums it appears in, who can see it, removal
// requests and history. In the viewer this panel is the right-hand info column.
const coords=p=>p&&typeof p==='object'&&p.lat!=null&&p.lon!=null?Math.abs(p.lat).toFixed(3)+'° '+(p.lat>=0?'N':'S')+', '+Math.abs(p.lon).toFixed(3)+'° '+(p.lon>=0?'E':'W'):null;
function photoView(item){
 // The panel is shown only in the viewer; outside it the shared frame still selects an item, which
 // is drawn as its title alone (no image or "who can see this" read for a panel nobody sees).
 if(!viewer)return el('article',{class:'fs-photo fs-idle'},el('h2',{},item.caption||el('span',{class:'muted'},'No caption')));
 const active=item.state==='active',bar=el('div',{class:'fs-toolbar fs-actions'}),version=seen;
 // As Immich's viewer: the photo's actions are icon buttons over the photo (named by aria-label and tooltip),
 // in its order (add to album, info, favourite, edit, delete, ⋮), not text buttons in the info panel.
 const acts=[];
 if(active&&can(T.edit))acts.push(iconButton('album','Add to album',()=>chooseAlbum([item.id]),'fs-vbtn'));
 acts.push(viewer.info);
 if(active&&can(T.update)){
  const fav=iconButton('heart',item.favorite?'Unfavourite':'Favourite',()=>write(T.update,{id:item.id,patch:{favorite:!item.favorite}},{version,check:itemCheck(item.id,{...item},['favorite']),keepId:item.id}),'fs-vbtn'+(item.favorite?' on':''));
  fav.setAttribute('aria-pressed',String(!!item.favorite));if(!item.favorite)fav.querySelector('path').setAttribute('fill','none');
  acts.push(fav,iconButton('edit','Edit details',()=>editDetails(item.id),'fs-vbtn'));
 }
 if(active&&can(T.trash))acts.push(iconButton('trash','Move to trash',()=>write(T.trash,{ids:[item.id]},{version,check:idsCheck([item.id],'active')}),'fs-vbtn'));
 if(active&&can(T.update)){
  const sum=el('summary',{class:'fs-vbtn','aria-label':'More actions',title:'More'});sum.append(icon('more'));
  const more=el('details',{class:'fs-more fs-vmore'},sum,el('div',{class:'fs-menu',role:'menu'},
   button(item.archived?'Unarchive':'Archive',()=>{more.open=false;return write(T.update,{id:item.id,patch:{archived:!item.archived}},{version,check:itemCheck(item.id,{...item},['archived']),keepId:item.id});})));
  acts.push(more);
 }
 viewer.actions.replaceChildren(...acts);
 // The photo's buttons appear once its read has answered: that too changes what lies under the pointer.
 if(viewer.drawn!==item.id){viewer.drawn=item.id;shield(viewer.d);}
 if(item.state==='trashed'&&can(T.restore))bar.append(button('Restore',()=>write(T.restore,{ids:[item.id]},{version,check:idsCheck([item.id],'trashed'),keepId:item.id}),'primary'));
 if(item.state==='trashed'&&can(T.purge))bar.append(button('Delete forever',()=>confirmPurge([item.id]),'danger'));
 const dims=item.width&&item.height?item.width+' × '+item.height:null;
 const fileText=f=>[f,item.kind==='video'?'Video':megapixels(item),dims,item.duration_ms?duration(item.duration_ms):null,size(item.declared_bytes)].filter(Boolean).join(' · ');
 const fileLine=el('strong',{},fileText(images.get(item.id)?.filename));
 const art=el('article',{class:'fs-photo'},bar,media(item,{large:true,onImage:img=>{fileLine.textContent=fileText(img.filename);}}),
  el('h2',{},item.caption||el('span',{class:'muted'},'No caption')),
  el('p',{class:'fs-when'},when(item.taken_at)+(placeOf(item)?' · '+placeOf(item):'')));
 if(item.state==='trashed')art.append(el('p',{class:'fs-warning'},'In the trash since '+when(item.trashed_at)+'. Deleted for good on '+when(item.purge_at)+'.'));
 art.append(el('section',{},el('h3',{},'People'),peopleEditor(item)));
 const where=coords(item.place);
 art.append(el('section',{class:'fs-details'},el('h3',{},'Details'),
  el('div',{class:'fs-detail-line'},el('span',{class:'fs-icon','aria-hidden':'true'},'◷'),el('div',{},el('strong',{},day(item.taken_at)),el('small',{},weekdayTime(item.taken_at)))),
  el('div',{class:'fs-detail-line'},el('span',{class:'fs-icon','aria-hidden':'true'},item.kind==='video'?'▶':'◧'),el('div',{},fileLine,el('small',{},(SOURCES[item.source]?.[0]||human(item.source))+(item.saved_from?' (from '+personName(item.saved_from.person_id)+')':'')+' · '+(item.backed_up?'backed up':'waiting to back up — not counted yet')))),
  placeOf(item)?el('div',{class:'fs-detail-line'},el('span',{class:'fs-icon','aria-hidden':'true'},'◎'),el('div',{},el('strong',{},placeOf(item)),where?el('small',{},where):null)):null,
  row('Added',when(item.added_at)),row('Archived',item.archived?'Yes':'No')));
 if(item.stack){
  const list=el('ul',{class:'fs-versions'});
  // Versions are told apart by their number, exact capture time (bursts are a second apart) and size.
  item.stack.versions.forEach((v,k)=>{const rec=record(v.id)||{id:v.id,state:v.state,kind:v.kind,width:v.width,height:v.height};
   list.append(el('li',{class:v.id===item.id?'current':''},el('span',{class:'fs-thumb'},media(rec,{known:!!record(v.id)})),
   el('span',{},'Version '+(k+1)+(v.id===item.id?' (this one)':'')+' · '+seconds(v.taken_at)+' · '+size(v.declared_bytes)+(v.state==='trashed'?' · in the trash':'')),v.is_cover?badge('Cover','shared'):null,
   !v.is_cover&&v.state==='active'&&can(T.update)?button('Make cover',()=>write(T.update,{id:v.id,patch:{make_cover:true}},{version,check:itemCheck(v.id,{...v,state:'active'}),keepId:item.id}),'quiet'):null,
   v.id!==item.id?button('Open',()=>{picked=v.id;return ui.select(v.id);},'quiet'):null));});
  art.append(el('section',{},el('h3',{},({edit:'Edited versions',burst:'Burst',duplicate:'Near-duplicates'}[item.stack.kind]||human(item.stack.kind))+' · '+plural(item.stack.versions.length,'version')),list));
 }
 viewerStrip(item);
 const albums=el('ul',{class:'fs-appears'});
 for(const a of item.albums){const s=A.albums.find(x=>x.id===a.album_id);
  albums.append(el('li',{},el('button',{type:'button',class:'fs-link fs-album-row',onclick:()=>openAlbum(a.album_id).catch(fail)},s?cover(s,{small:true}):el('span',{class:'fs-media none empty-album small'}),
   el('span',{},el('strong',{},a.title),el('small',{},(s?plural(s.item_count,'item')+' · ':'')+(a.shared?'Shared':'Private')+(a.shows_item?'':' · hidden while in the trash'))))));}
 const here=ui.section.startsWith('album:')?A.details[ui.section.slice(6)]:null;
 const inHere=here?.entries.filter(e=>e.mine).map(e=>e.id)||[];
 const tools=el('div',{class:'fs-toolbar'});
 if(here&&inHere.includes(item.id)&&can(T.edit)){
  const i=inHere.indexOf(item.id);
  // Reordering sends the whole order as shown, so it needs that order unchanged; removing needs the item still there.
  const orderCheck=albumCheck(here.id,a=>JSON.stringify(a.entries.filter(e=>e.mine).map(e=>e.id))===JSON.stringify(inHere)?null:'The order of “'+a.title+'” changed elsewhere since this was shown. Look at it again, then move the photo.');
  if(i>0)tools.append(button('Move earlier',()=>write(T.edit,{id:here.id,order:[...inHere.slice(0,i-1),item.id,inHere[i-1]]},{version,check:orderCheck,keepId:item.id}),'quiet'));
  if(i<inHere.length-1)tools.append(button('Move later',()=>write(T.edit,{id:here.id,order:[...inHere.slice(0,i),inHere[i+1],item.id]},{version,check:orderCheck,keepId:item.id}),'quiet'));
  tools.append(button('Remove from “'+here.title+'”',()=>write(T.edit,{id:here.id,remove_ids:[item.id]},{version,check:albumCheck(here.id,a=>a.entries.some(e=>e.id===item.id)?null:'This photo is no longer in “'+a.title+'”.')}),'quiet danger'));
 }
 art.append(el('section',{},el('h3',{},'Appears in'),item.albums.length?albums:el('p',{class:'muted'},'Not in any album.'),tools));
 if(can(T.exposure)){
  const area=el('div',{class:'fs-exposure'},el('p',{class:'muted'},'Checking…'));
  art.append(el('section',{},el('h3',{},'Who can see this'),area));
  look(T.exposure,{id:item.id}).then(x=>{if(area.isConnected)area.replaceChildren(exposureView(x));}).catch(e=>area.replaceChildren(el('p',{class:'muted'},say(e))));
 }
 if(item.removal_requests.length||item.removal_history.length)art.append(el('section',{},el('h3',{},'Removal requests'),el('ul',{class:'fs-list'},
  item.removal_requests.map(r=>el('li',{},personName(r.from_person_id)+' · '+stateName(r.state))),
  item.removal_history.map(h=>el('li',{},'Taken down for '+personName(h.person_id)+' on '+day(h.at))))));
 art.append(el('details',{class:'fs-history'},el('summary',{},'History · '+item.history.length+(item.history.length===1?' entry':' entries')),
  el('ul',{class:'fs-list'},[...item.history].reverse().map(h=>el('li',{},when(h.at)+' · '+historyLine(h))))));
 viewerShow(item);setTimeout(redrawn,0);
 return art;
}

// ---------- the viewer ----------
// Clicking a tile opens the item full screen: the picture fitted to the window, previous and next
// (buttons and arrow keys) through the order of the view it was opened from, Esc or ← to close, and
// the info panel as a right-hand column that Info shows and hides (a full-screen sheet on a phone).
// The info column is the page's one detail panel, moved into the viewer while it is open, so every
// action in it is the same control with the same version handling as on the page.
let viewer=null;
function openViewer(id){
 if(!viewer){
  const stage=el('div',{class:'fs-stage'}),info=iconButton('info','Info',()=>{viewer.d.classList.toggle('no-info');info.setAttribute('aria-pressed',String(!viewer.d.classList.contains('no-info')));},'fs-vbtn fs-info-toggle');info.setAttribute('aria-pressed','true');
  const actions=el('div',{class:'fs-vactions',role:'toolbar','aria-label':'Photo actions'},info);
  const prev=el('button',{type:'button',class:'fs-vbtn fs-prev','aria-label':'Previous',title:'Previous',onclick:()=>step(-1)},'‹'),next=el('button',{type:'button',class:'fs-vbtn fs-next','aria-label':'Next',title:'Next',onclick:()=>step(1)},'›');
  const top=el('div',{class:'fs-vtop'},el('button',{type:'button',class:'fs-vbtn fs-back','aria-label':'Close',title:'Close (Esc)',onclick:()=>closeViewer()},'←'),el('span',{class:'fs-vtitle'}),actions);
  const strip=el('div',{class:'fs-strip',role:'group','aria-label':'Versions in this stack'});
  const d=el('dialog',{class:'fs-viewer','aria-label':'Photo viewer'},el('div',{class:'fs-vmain'},top,stage,prev,next,strip));
  if(narrow())d.classList.add('no-info');
  d.addEventListener('cancel',e=>{e.preventDefault();closeViewer();});
  d.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog.fs-dialog[open]'))return;
   if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}else if(e.key==='ArrowRight'){e.preventDefault();step(1);}});
  // The page behind keeps its place: the window's scroll position is kept and given back on closing
  // (locking the page for the viewer would otherwise reset it to the top).
  const scroll=window.scrollY,opener=focusKey(document.activeElement);
  document.body.append(d);d.showModal();document.documentElement.classList.add('fs-locked');shield(d);
  const detail=document.querySelector('.detail'),home=detail.parentNode,after=detail.nextSibling;
  const head=el('div',{class:'fs-info-head'},el('button',{type:'button','aria-label':'Hide the panel',title:'Close',onclick:()=>{d.classList.add('no-info');info.setAttribute('aria-pressed','false');}},'✕'),el('span',{},'Info'));
  d.append(head,detail);
  // The page behind the viewer is not drawn, so its status banner (confirmations and refusals) moves
  // into the viewer while it is open, over the picture.
  const status=document.querySelector('#status'),statusHome=status?.parentNode,statusAfter=status?.nextSibling;
  if(status)d.querySelector('.fs-vmain').append(status);
  viewer={d,stage,prev,next,strip,info,actions,title:top.querySelector('.fs-vtitle'),detail,home,after,status,statusHome,statusAfter,id:null,scroll,opener};
 }
 viewer.id=id;viewerStage(id);address(ui.section,id);
 return ui.select(id).catch(fail);
}
function step(by){if(!viewer)return;const k=viewer.order.indexOf(viewer.id),to=viewer.order[k+by];if(!to)return;picked=to;viewer.id=to;viewerStage(to);{const r=fromHistory;fromHistory=true;address(ui.section,to);fromHistory=r;}ui.select(to).catch(fail);}
function viewerStage(id){
 viewer.order=[...document.querySelectorAll('#records [data-record-id]')].map(b=>b.dataset.recordId);
 const r=record(id)||(ui.selected?.id===id?ui.selected:{id,state:'active'});
 viewer.stage.replaceChildren(media(r,{large:true,known:!!record(id)}));
 viewer.title.textContent=r.caption||(r.taken_at?dayHead(r.taken_at):'');
 const k=viewer.order.indexOf(id);viewer.prev.disabled=k<=0;viewer.next.disabled=k<0||k>=viewer.order.length-1;
}
// Called whenever the panel draws an item: in the viewer the stage follows it (after a write the
// view is read again and the panel may move to another item).
function viewerShow(item){if(viewer&&viewer.id!==item.id){viewer.id=item.id;viewerStage(item.id);}}
// The versions of a stack as a strip of small thumbnails along the bottom of the picture, the one
// shown framed; choosing one opens it (as Open in the panel's version list does).
function viewerStrip(item){
 if(!viewer)return;
 const versions=item.stack?.versions||[];
 viewer.d.classList.toggle('has-strip',versions.length>1);
 viewer.strip.replaceChildren(...(versions.length>1?versions.map((v,k)=>{
  const rec=record(v.id)||{id:v.id,state:v.state,kind:v.kind,width:v.width,height:v.height};
  return el('button',{type:'button',class:'fs-strip-thumb','data-version-id':v.id,'aria-pressed':String(v.id===item.id),'aria-label':'Version '+(k+1)+(v.is_cover?', cover':'')+(v.state==='trashed'?', in the trash':''),title:'Version '+(k+1)+' · '+seconds(v.taken_at),
   onclick:()=>{if(v.id===item.id)return;picked=v.id;ui.select(v.id).catch(fail);}},media(rec,{known:!!record(v.id)}),v.is_cover?el('span',{class:'fs-strip-cover','aria-hidden':'true'},'Cover'):null);
 }):[]));
}
// Closing gives the page back its scroll position, puts keyboard focus on the tile of the photo that was
// shown (or the control that opened the viewer) and covers the page for a moment (see "pointer and focus").
function closeViewer({restore=true}={}){
 if(!viewer)return;const v=viewer;viewer=null;
 v.home.insertBefore(v.detail,v.after&&v.after.parentNode===v.home?v.after:null);
 if(v.status)v.statusHome.insertBefore(v.status,v.statusAfter&&v.statusAfter.parentNode===v.statusHome?v.statusAfter:null);
 v.d.close();v.d.remove();document.documentElement.classList.remove('fs-locked');
 if(restore){
  window.scrollTo(0,v.scroll);
  const tile=document.querySelector('#records [data-record-id="'+CSS.escape(v.id||'')+'"]');
  (tile||findAgain(v.opener))?.focus({preventScroll:true});
  shield();
 }
 if(!fromHistory){fromHistory=true;address(ui.section);fromHistory=false;}
}

// ---------- reads per view ----------
// Every load of the view (the first, Refresh, a search, after each of the page's own writes, and when
// a read shows the library has changed) reads in one batch: every page of the items, the trash, the
// account, the albums, the requests, the open album, and what the open view needs (storage,
// notifications, the albums behind Sharing and Requests). Nothing from an earlier load is kept
// except image bytes. If the answers of one batch carry different versions (something committed
// while it was being read), the batch is read again.
// What the open view needs beyond the albums list: each entry reads and returns how to store it.
function missing(section){
 const need=[],get=(name,args,put)=>need.push(reader=>reader(name,args).then(r=>()=>put(r)));
 const albumFor=id=>get(T.album,{id},r=>{A.details[id]=r.album;});
 if(section==='storage'&&A.storage===undefined){if(can(T.storage))get(T.storage,{},r=>{A.storage=r.storage;});else A.storage=null;}
 if(section==='activity'&&A.notifications===undefined){if(can(T.notifications))get(T.notifications,{},r=>{A.notifications=r.notifications;});else A.notifications=[];}
 if(!can(T.album))return need;
 if(section.startsWith('album:')){const id=section.slice(6);if(A.albums.some(a=>a.id===id&&!a.deleted_at)&&!A.details[id])albumFor(id);}
 if(section==='sharing')for(const a of A.albums.filter(a=>!a.deleted_at&&(a.members.joined||a.members.invited||a.active_links.length)&&!A.details[a.id]))albumFor(a.id);
 // Requests name members' photos by who added them: read the albums that hold contributions.
 if(section==='requests'&&A.removals.some(r=>r.items.some(i=>!i.mine)))for(const a of A.albums.filter(a=>a.contribution_count&&!a.deleted_at&&!A.details[a.id]))albumFor(a.id);
 return need;
}
// Reached through navigation, not a load: the reads count only if they answer with the view's
// version; otherwise the library has changed and the whole view is read again.
async function ensure(section){
 const view=A,versions=[],need=missing(section),app=document.querySelector('#app');
 app.setAttribute('aria-busy','true');
 try{
  const puts=await Promise.all(need.map(f=>f((n,a)=>read(n,a).then(r=>{versions.push(r.version);return r;}))));
  if(view!==A)return false;
  if(versions.every(v=>same(v,seen))){for(const put of puts)put();if(ui.section===section)await ui.navigate(section);return true;}
 }finally{app.setAttribute('aria-busy','false');}
 await ui.refresh();return false;
}
// The shared search box refreshes on every keystroke; Fernshelf waits for a pause in typing, since
// a refresh is several calls.
let searchTimer=null,searchHooked=false;
function debounceSearch(){
 const box=document.querySelector('.toolbar input[type=search]');if(searchHooked||!box)return;searchHooked=true;
 // Typing in it on another view opens the results in Photos.
 box.addEventListener('input',e=>{e.stopImmediatePropagation();clearTimeout(searchTimer);searchTimer=setTimeout(async()=>{try{if(!SEARCH_VIEWS.includes(ui.section)){closeViewer({restore:false});picking=false;chosen.clear();sessionStorage.setItem('fernshelf-section','photos');await ui.navigate('photos');}await ui.refresh();}catch(e){fail(e);}},450);},true);
}
// The search box and the Filters panel belong to the library views (Photos, Favourites, Archive), as
// on the reference product, where searching opens a results page: their results are read on their
// own and shown only there. The library itself (every item and the trash) is always read whole, so
// Trash, Storage, Duplicates, albums and "Empty trash…" never see a search.
const SEARCH_VIEWS=['photos','favorites','archive'];
let hits=null;
async function loadView(u){
 const text=SEARCH_VIEWS.includes(u.section)?document.querySelector('.toolbar input[type=search]')?.value||'':'';
 // The filters of the Filters panel are the App's own items.search arguments; dates are local days.
 const f={...(filters.label_id?{label_id:filters.label_id}:{}),...(filters.place?{place:filters.place}:{}),...(filters.start?{start:filters.start}:{}),...(filters.end?{end:filters.end}:{}),
  ...(filters.kind?{kind:filters.kind}:{}),...(filters.favorite?{favorite:true}:{}),...(filters.archived?{archived:true}:{}),...(filters.album_id?{album_id:filters.album_id}:{})};
 const base={limit:PAGE},query=SEARCH_VIEWS.includes(u.section)&&(text||Object.keys(f).length)?{limit:PAGE,...(text?{text}:{}),...f}:null;
 const open=u.section.startsWith('album:')?u.section.slice(6):null;
 for(let attempt=1;;attempt++){
  const versions=[];
  const r=(name,args)=>read(name,args).then(x=>{versions.push(x.version);return x;});
  const opt=(name,args={},when=true)=>when&&u.has(name)?r(name,args):Promise.resolve(null);
  // The cursor of items.search is an offset: after the first page the others are read together.
  const pages=async args=>{const first=await r(T.search,args),rest=[];for(let o=PAGE;o<first.total;o+=PAGE)rest.push(r(T.search,{...args,cursor:String(o)}));return [...first.rows,...(await Promise.all(rest)).flatMap(x=>x.rows)];};
  // The reads are independent, so they are sent together; the Host passes them to the App in turn.
  const [rows,trashed,found,account,albums,removals,openAlbum,storage,notifications]=await Promise.all([
   pages(base),pages({...base,state:'trashed'}),query?pages(query):Promise.resolve(null),opt(T.account),opt(T.albums),opt(T.removals),
   open&&can(T.album)?r(T.album,{id:open}).catch(e=>(e.code==='not_found'?null:Promise.reject(e))):Promise.resolve(null),
   opt(T.storage,{}),opt(T.notifications,{},u.section==='activity')]);
  A={account:account?.account||null,labels:account?.labels||[],people:account?.people||[],albums:albums?.albums||[],removals:removals?.removals||[],
   details:openAlbum?{[open]:openAlbum.album}:{},storage:storage?.storage||null,notifications:u.section==='activity'?notifications?.notifications||[]:undefined};
  const puts=await Promise.all(missing(u.section).map(f=>f(r)));
  for(const put of puts)put();
  const consistent=versions.every(v=>same(v,versions[0]));
  if(consistent||attempt>=3){
   u.records.length=0;u.records.push(...rows,...trashed);hits=found;
   seen=consistent?versions[0]:null;
   if(!consistent)ui.error(Error('The library is changing while it is being read. Refresh in a moment before making changes.'));
   return;
  }
 }
}

// ---------- the page frame ----------
// The shared Host draws the sidebar, the search box and a Refresh button. Fernshelf arranges them as
// the reference products do: one top bar across the whole window with the name, a wide search pill
// with a Filters button, Refresh as an icon, the Activity bell and the account's initials; below it
// the sidebar with a "Library" label, the three most recent albums under Albums and the storage meter
// at the bottom of every page; on a phone one top bar with a menu button that opens the navigation as
// a drawer. An album page and the viewer take the whole window.
let shellReady=false,drawnView=null;
function decorateShell(){
 const bar=document.querySelector('.toolbar'),search=searchBox();
 if(!shellReady&&bar&&search){
  shellReady=true;
  search.placeholder='Search your photos';
  const refresh=[...bar.querySelectorAll('button')].find(b=>b.textContent==='Refresh');
  if(refresh){refresh.textContent='↻';refresh.setAttribute('aria-label','Refresh');refresh.title='Refresh';refresh.classList.add('fs-icon-button');}
  const pill=el('div',{class:'fs-search'},el('span',{class:'fs-search-icon','aria-hidden':'true'},'⌕'));
  const back=el('button',{type:'button',class:'fs-icon-button fs-search-back','aria-label':'Back from search',title:'Back',onclick:()=>{searchBox().value='';filters={};return ui.refresh().catch(fail);}},'←');
  search.replaceWith(pill);pill.before(back);pill.append(search,el('button',{type:'button',class:'fs-filter-button',title:'Search filters','aria-label':'Search filters',onclick:()=>filterPanel()},'⚲ Filters'));
  const menu=el('button',{type:'button',class:'fs-icon-button fs-menu-button','aria-label':'Menu',title:'Menu',onclick:()=>document.body.classList.toggle('fs-drawer')},'☰');
  // The top bar moves out of the main column to span the window above the sidebar, and takes the name.
  const brand=document.querySelector('.sidebar .brand');
  bar.prepend(menu,...(brand?[brand]:[]));
  document.querySelector('.app-shell')?.prepend(bar);
  bar.append(el('button',{type:'button',class:'fs-icon-button fs-bell','aria-label':'Activity',title:'Activity',onclick:()=>{closeViewer();return ui.navigate('activity').catch(fail);}},'✉'),el('span',{class:'avatar small fs-me','aria-hidden':'true'}));
  document.querySelector('.sidebar')?.addEventListener('click',e=>{if(e.target.closest('nav button')){document.body.classList.remove('fs-drawer');dropToast();}});
  document.querySelector('.app-shell')?.append(el('div',{class:'fs-scrim',onclick:()=>document.body.classList.remove('fs-drawer')}));
 }
 const me=document.querySelector('.fs-me');if(me&&A.account){me.textContent=initials(A.account.display_name);me.title=A.account.display_name;}
 const foot=document.querySelector('.sidebar-foot');if(!foot)return;
 const s=A.storage;
 if(!s){foot.replaceChildren(el('div',{class:'fs-storage-foot'},el('strong',{},A.account?.display_name||''),el('small',{},A.account?.plan||'')));return;}
 const meter=el('span',{class:'fs-thin-meter','aria-hidden':'true'},el('span',{}));meter.firstChild.style.width=Math.min(100,s.used_bytes/s.quota_bytes*100)+'%';
 foot.replaceChildren(el('button',{type:'button',class:'fs-storage-foot',title:'Open storage',onclick:()=>{closeViewer();return ui.navigate('storage').catch(fail);}},
  el('strong',{},'Storage'),el('small',{},size(s.used_bytes)+' of '+size(s.quota_bytes)+' used'),meter));
}
function decorateNav(u){
 const acts=document.querySelector('.sidebar .actions');
 if(acts&&can(T.create)&&!acts.querySelector('.fs-new-album'))acts.append(el('button',{type:'button',class:'primary fs-new-album',onclick:()=>createAlbum().catch(fail)},'New album'));
 const nav=document.querySelector('.sidebar nav');if(!nav)return;
 const buttons=[...nav.querySelectorAll(':scope > button')],at=label=>buttons.find(b=>b.querySelector('span:nth-child(2)')?.textContent===label);
 const fav=at('Favourites');if(fav)nav.insertBefore(el('p',{class:'fs-nav-label'},'Library'),fav);
 const albums=at('Albums');
 if(albums&&A.albums){
  const open=u.section.startsWith('album:')?u.section.slice(6):null,box=el('div',{class:'fs-nav-albums'});
  for(const a of recentAlbums())box.append(el('button',{type:'button',class:'fs-nav-album','data-nav-album':a.id,'aria-current':a.id===open?'page':false,title:a.title,onclick:()=>openAlbum(a.id).catch(fail)},cover(a,{small:true}),el('span',{},a.title)));
  albums.after(box);
 }
}

// ---------- App configuration for the shared mount ----------
export const config={
 id:'fernshelf',title:'Fernshelf',description:'Your photo library: albums, sharing, removal requests, storage and trash.',
 // The shared list read only starts a load; the view's own batch reads the items again with
 // everything else, so that all of it carries one version.
 list:T.search,collection:'rows',queryField:'text',listArgs:{limit:1},get:T.get,item:'item',
 heading:titleOf,subtitle:i=>day(i.taken_at),symbol:'❦',searchLabel:'Search captions',initialSection:'photos',
 labels:{title:'Album title'},
 // New album is listed for the shared mount but drawn by this page (createAlbum), only when can(T.create).
 actions:[{label:'New album',tool:T.create,hidden:true,primary:true,submit:'Create album',success:'Album created.'}],
 load:async u=>{
  debounceSearch();
  loadingView=true;seen=null;queue.length=0;
  try{await loadView(u);}finally{loadingView=false;}
  decorateShell();watchStatus();
  return A;
 },
 sections:u=>{
  const pending=new Set(A.removals?.filter(r=>r.state==='pending').flatMap(r=>r.item_ids)),s=A.storage;
  const big=new Set(s?[...s.largest_items.map(x=>x.id),...s.duplicate_item_ids]:[]),dupSet=new Set(duplicates().map(r=>r.id));
  const open=u.section.startsWith('album:')&&A.albums?.find(a=>a.id===u.section.slice(6)&&!a.deleted_at),openDetails=open&&A.details[open.id];
  const pendingCount=A.removals?.filter(r=>r.state==='pending').length||0;
  return [
   // While searching with "Archived only", archived items are the results the Photos view shows.
   {id:'photos',label:'Photos',symbol:'▦',filter:i=>i.state==='active'&&(!i.archived||(!!filters.archived&&searching()))},
   {id:'favorites',label:'Favourites',symbol:'♥',filter:i=>i.state==='active'&&i.favorite},
   {id:'albums',label:'Albums',symbol:'▣',filter:()=>false,count:false},
   ...(open?[{id:u.section,label:open.title,symbol:'↳',filter:i=>!!openDetails?.entries.some(e=>e.id===i.id)}]:[]),
   {id:'sharing',label:'Sharing',symbol:'⇄',filter:()=>false,count:false},
   {id:'requests',label:pendingCount?'Requests · '+pendingCount+' new':'Requests',symbol:'⚑',filter:i=>pending.has(i.id),count:false},
   {id:'storage',label:'Storage',symbol:'☁',filter:i=>big.has(i.id)&&i.state==='active',count:false},
   {id:'duplicates',label:'Duplicates',symbol:'⧉',filter:i=>dupSet.has(i.id)&&i.state==='active'},
   {id:'activity',label:'Activity',symbol:'✉',filter:()=>false,count:false},
   {id:'archive',label:'Archive',symbol:'▤',filter:i=>i.state==='active'&&i.archived},
   {id:'trash',label:'Trash',symbol:'⌫',filter:i=>i.state==='trashed'}
  ];
 },
 renderList:(shown,u)=>{
  const s=u.section;
  // An album opens as a page of its own over the whole window; its back button returns to the last other view.
  document.body.classList.toggle('fs-full',s.startsWith('album:'));
  if(!s.startsWith('album:'))lastView=s;
  address(s,viewer?viewer.id:null);routeReady=true;
  if(openOnLoad&&!missing(s).length){const id=openOnLoad;openOnLoad=null;setTimeout(()=>{if(record(id))openViewer(id);else address(s);},0);}
  if(missing(s).length){
   // Reached through navigation, not a load: read what this view needs, then draw it again.
   if(!loadingView)ensure(s).catch(fail);
   return el('div',{class:'empty'},el('p',{},'Loading…'));
  }
  // Moving to another view changes what lies under the pointer (see "pointer and focus").
  if(drawnView!==s){if(drawnView)shield();drawnView=s;window.scrollTo(0,0);
   // Leaving the library views leaves their search, as on the reference product.
   if(!SEARCH_VIEWS.includes(s)&&(searchBox()?.value||Object.keys(filters).length)){searchBox().value='';filters={};hits=null;}}
  setTimeout(redrawn,0);
  document.body.dataset.view=['albums','sharing','requests','storage','duplicates','activity'].includes(s)?'overview':'items';
  document.body.dataset.section=s.startsWith('album:')?'album':s;
  document.body.classList.toggle('fs-search-page',searching()&&['photos','favorites','archive'].includes(s));
  decorateNav(u);document.body.classList.remove('fs-drawer');
  if(s==='albums')return albumsView();
  if(s.startsWith('album:'))return albumView(s.slice(6));
  if(s==='sharing')return sharingView();
  if(s==='requests')return requestsView();
  if(s==='storage')return storageView();
  if(s==='duplicates')return duplicatesView();
  if(s==='activity')return activityView();
  // Searching, a library view shows the search's own results (see loadView).
  return libraryView(searching()?hits.filter(config.sections(u).find(x=>x.id===s).filter):shown,u);
 },
 view:photoView,
 // with nothing selected the viewer's photo actions go too (only Info stays)
 emptyView:u=>(viewer&&viewer.actions.replaceChildren(viewer.info),el('div',{class:'empty'},el('h3',{},{albums:'Choose an album',sharing:'Who sees what',activity:'Activity',requests:'Removal requests'}[u.section]||'Nothing selected'),
  el('p',{},{albums:'Open an album to see its items, members and links.',sharing:'Open an album to change its members or links.',activity:'Open a notice to go to the album or request it is about.',requests:'Select a photo in a request to see where it is visible.'}[u.section]||'Select an item to see its details.'))),
 sectionAfter:(tool,args,result)=>{report(tool,args,result);return null;}
};

// App styles are added to the shared stylesheet through the CSS object model (no inline styles,
// no extra file route), scoped to this App's body.
const RULES=`
body[data-app=fernshelf]{--accent:#2f6f8f;--soft:#e7f1f6;--row:160px}
html.fs-locked,html.fs-locked body{overflow:hidden;height:100vh}
html.fs-locked .app-shell{height:100vh;overflow:hidden;visibility:hidden}
body[data-app=fernshelf] .app-shell{grid-template-columns:256px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
body[data-app=fernshelf] .app-shell>.toolbar{grid-column:1/-1;grid-row:1;position:sticky;top:0;z-index:10;background:#fff;height:72px;padding:0 24px 0 12px;border-bottom:1px solid var(--line)}
body[data-app=fernshelf] .toolbar .brand{flex:0 0 232px;padding:0 0 0 12px;gap:10px}
body[data-app=fernshelf] .toolbar .brand h1{font-size:21px}
body[data-app=fernshelf] .sidebar{background:#fff;gap:18px;grid-row:2;position:sticky;top:72px;align-self:start;height:calc(100vh - 72px);overflow:auto;padding:14px 16px 16px}
body[data-app=fernshelf] .app-main{grid-row:2}
body.fs-full[data-app=fernshelf] .app-shell{display:block}
body.fs-full[data-app=fernshelf] .app-shell>.toolbar,body.fs-full[data-app=fernshelf] .sidebar,body.fs-full[data-app=fernshelf] .collection-head{display:none}
body[data-app=fernshelf] .sidebar nav{gap:2px}
body[data-app=fernshelf] .sidebar nav button{border-radius:0 22px 22px 0;margin-left:-16px;padding-left:29px}
body[data-app=fernshelf] .sidebar nav button[aria-current=page]{background:var(--soft)}
body[data-app=fernshelf] .workspace{grid-template-columns:minmax(0,1fr);min-height:calc(100vh - 72px)}
body[data-app=fernshelf] .workspace>.detail{display:none}
body[data-app=fernshelf] .collection{border-right:0}
body[data-app=fernshelf] .detail-actions{display:none}
body[data-app=fernshelf][data-view=overview] .collection-count{display:none}
body[data-app=fernshelf] #records{padding-bottom:30px;max-height:none;overflow:visible}
body[data-app=fernshelf] [hidden]{display:none!important}
body[data-app=fernshelf] .toolbar{gap:12px}
body[data-app=fernshelf] .toolbar button{margin-left:0}
.fs-menu-button{display:none}
.fs-search{flex:1;display:flex;align-items:center;gap:6px;max-width:760px;background:#eef1f5;border-radius:24px;padding:0 6px 0 16px}
.fs-search input{flex:1;background:transparent!important;max-width:none!important;padding:12px 4px!important}
.fs-search-icon{color:#5d6b7e;font-size:18px}
.fs-filter-button{border:0!important;background:transparent;color:#3f4d60!important;font-size:12px;padding:8px 12px;border-radius:18px}
.fs-filter-button:hover{background:#e1e6ed}
.fs-icon-button{border:0;background:transparent;font-size:18px!important;width:40px;height:40px;border-radius:50%;padding:0;color:#3f4d60!important;margin-left:auto}
.fs-icon-button:hover{background:#eef1f5}
.fs-bell{margin-left:0;font-size:16px!important}
.fs-me{width:36px;height:36px;font-size:13px;background:#f0b429;color:#fff;flex-shrink:0}
.fs-nav-label{font-size:11px;color:#6b7788;margin:14px 0 4px 13px}
.fs-nav-albums{display:flex;flex-direction:column;gap:1px;margin:0 0 4px}
body[data-app=fernshelf] .sidebar nav .fs-nav-album{padding:5px 10px 5px 46px;font-size:12px;gap:8px}
.fs-nav-album span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fs-media.small{position:relative!important;width:24px;height:24px;flex:0 0 24px;border-radius:4px;aspect-ratio:auto!important;margin:0!important}
.fs-storage-foot{display:flex;flex-direction:column;gap:3px;width:100%;text-align:left;border:0;background:#f4f6f8;border-radius:12px;padding:12px 14px}
.fs-storage-foot strong{font-size:12px}.fs-storage-foot small{font-size:11px;color:#5d6b7e}
.fs-thin-meter{display:block;height:4px;border-radius:2px;background:#dfe4ea;overflow:hidden;margin-top:4px}
.fs-thin-meter span{display:block;height:100%;background:var(--accent)}
body[data-app=fernshelf] .sidebar-foot{border-top:0;padding:8px 0 0}
.fs-pane{display:flex;flex-direction:column;gap:6px}
.fs-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 22px 6px;flex-wrap:wrap}
.fs-head>p{font-size:12px;max-width:640px}
.fs-banner{font-size:13px!important;color:#6b7788;max-width:none!important;flex-basis:100%;padding:4px 0 2px}
.fs-pad{padding:0 22px}
.fs-bulk{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.fs-bulk button,.fs-toolbar button{font-size:12px;padding:6px 11px}
.fs-bulk strong{font-size:13px;margin-right:4px}
.picking .fs-bulk{background:var(--soft);border-radius:22px;padding:4px 10px;flex-basis:100%}
button.quiet{border-color:transparent;background:transparent;color:#5d6b7e}
button.danger{color:#b4473a}
button.primary.danger{background:#b4473a;border-color:#b4473a;color:#fff}
button.on{color:#c2416b;border-color:#f0c6d4;background:#fff5f8}
.fs-month{font-size:13px;font-weight:650;padding:16px 22px 8px;color:#38475a}
.fs-grid-rail{display:grid;grid-template-columns:minmax(0,1fr) 44px}
.fs-rail{position:sticky;top:8px;align-self:start;display:flex;flex-direction:column;gap:1px;max-height:calc(100vh - 20px);overflow:auto;padding:4px 0}
.fs-rail button{border:0;background:transparent;padding:1px 2px;font-size:10px;color:#6b7788;display:flex;flex-direction:column;align-items:flex-end;line-height:1.25}
.fs-rail button strong{font-size:11px;color:#2d3a4b;margin-top:6px}
.fs-rail button:hover span{color:var(--accent)}
.fs-days{display:flex;flex-wrap:wrap;gap:14px 8px;padding:0 22px;align-items:flex-start}
.fs-day{flex:0 1 calc(var(--w) * var(--row) + 4px * var(--n));min-width:0;max-width:100%;display:flex;flex-direction:column;gap:6px}
.fs-day.wide{flex-basis:100%}
.fs-day-head{display:flex;flex-direction:column;font-size:13px;font-weight:600;color:#1f2b3a;min-height:34px;justify-content:flex-end;white-space:nowrap;overflow:hidden}
.fs-day-head span{overflow:hidden;text-overflow:ellipsis}
.fs-day-head small{font-size:11px;font-weight:400;color:#6b7788;overflow:hidden;text-overflow:ellipsis}
.fs-day-tiles{display:flex;flex-wrap:wrap;gap:4px}
.fs-day-tiles::after{content:'';flex:9999 1 0}
/* A tile has its photo's own proportions at the row height wherever it is (a lone tile, a small grid in a card,
   a dialog or a picker never stretches to the width); only the justified rows of the timeline size tiles otherwise. */
.fs-tile,body[data-app=fernshelf] .record.fs-tile{position:relative;display:block;flex:0 0 auto;width:calc(var(--a,1) * var(--row));height:var(--row);max-width:100%;padding:0;border:0;border-radius:0;overflow:hidden;background:#e9edf1}
.fs-days.flat .fs-tile{max-width:calc(var(--a,1) * var(--row) * 1.6)}
body[data-app=fernshelf] .record.fs-tile[aria-pressed=true]{box-shadow:inset 0 0 0 3px var(--accent)}
.fs-tile:hover .fs-media img,.fs-tile:focus-visible .fs-media img{filter:brightness(.88)}
.fs-tile:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
.fs-media{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:6px;background:#e9edf1;color:#8a96a6}
.fs-media.pending{background:#eef1f4}
.fs-media img{width:100%;height:100%;object-fit:cover;display:block}
.fs-media.loaded{display:block}
.fs-media.loaded.natural{display:grid;place-items:center}
.fs-media.natural img{width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain}
.fs-head select{width:auto;padding:6px 10px;font-size:12px}
.fs-media.large{position:relative;aspect-ratio:4/3;border-radius:10px;margin:14px 0 18px}
.fs-media.large img{object-fit:contain;background:#1b2229}
.fs-media.large small{font-size:12px;color:inherit}
.fs-media.empty-album{position:relative;aspect-ratio:1/1;background:#eef1f4}
.fs-marks{position:absolute;left:6px;bottom:5px;display:flex;gap:3px;align-items:center;pointer-events:none}
.fs-heart{color:#fff;font-size:17px;text-shadow:0 1px 3px #0009;line-height:1}
.fs-media.none ~ .fs-marks .fs-heart{color:#c2416b;text-shadow:none}
.fs-corner{position:absolute;right:6px;top:5px;pointer-events:none}
.fs-badge{display:inline-block;font-size:10px;line-height:1.4;padding:1px 6px;border-radius:9px;background:#ffffffd9;color:#38475a;font-weight:600}
.fs-badge.stack,.fs-badge.video{background:#0000;color:#fff;text-shadow:0 1px 3px #000c;font-size:11px;padding:0}
.fs-media.none ~ .fs-corner .fs-badge.stack,.fs-media.none ~ .fs-corner .fs-badge.video{color:#4a5668;text-shadow:none}
.fs-badge.days{background:#1f2b3acc;color:#fff}.fs-badge.urgent{background:#b4473a;color:#fff}
.fs-badge.shared{background:var(--soft);color:var(--accent)}.fs-badge.link{background:#fff4dc;color:#8a5b00}
.fs-badge.member{background:#24323fcc;color:#fff}
.fs-badge.pending{background:#fff1d6;color:#8a5b00}.fs-badge.honored{background:var(--soft);color:var(--accent)}.fs-badge.declined{background:#fbe9e7;color:#a2392d}.fs-badge.withdrawn{background:#eef0f3;color:#68758a}
.fs-check{position:absolute;top:6px;left:6px;width:22px;height:22px;border-radius:50%;border:2px solid #fff;background:#0003;color:transparent;font-size:12px;line-height:18px;text-align:center;opacity:0;box-shadow:0 0 3px #0006;cursor:pointer}
.fs-tile:hover .fs-check,.fs-tile:focus-visible .fs-check,.fs-tile:focus-within .fs-check,.picking .fs-check,dialog .fs-check{opacity:1}
.fs-tile.chosen .fs-check{background:var(--accent);color:#fff;opacity:1}
.fs-tile.chosen .fs-media{transform:scale(.88);border-radius:6px}
.fs-tile.contribution .fs-marks{left:6px;bottom:6px}
.fs-grid.small{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0;--row:72px}
.fs-albums{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:20px;padding:6px 22px 24px}
.fs-albums.compact{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.fs-album-card{display:flex;flex-direction:column;gap:3px;padding:0;border:0;background:transparent;text-align:left}
.fs-album-card .fs-media{position:relative;aspect-ratio:1/1;border-radius:12px;margin-bottom:6px;overflow:hidden}
.fs-album-card strong{font-size:14px}.fs-album-card small{font-size:12px;color:#5d6b7e}
.fs-range{color:#38475a!important}
.fs-album-state{display:flex;gap:4px;flex-wrap:wrap}
.fs-seg{display:inline-flex;border:1px solid var(--line);border-radius:20px;overflow:hidden}
.fs-seg button{border:0;border-radius:0;padding:6px 14px;font-size:12px;background:#fff}
.fs-seg button[aria-pressed=true]{background:var(--soft);color:var(--accent);font-weight:600}
.fs-album-head{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:0 24px 14px}
.fs-album-bar{align-self:stretch;display:flex;align-items:center;gap:8px;height:64px;margin:0 -12px 18px;padding:0 6px}
.fs-bar-gap{flex:1}
.fs-album-back{border:0;background:transparent;color:#1f2b3a;font-size:22px;width:42px;height:42px;border-radius:50%;padding:0;line-height:1}.fs-album-back:hover{background:#eef1f5}
body.fs-full[data-app=fernshelf] .app-main{min-height:100vh}
.fs-album-tools{gap:4px}
.fs-album-refresh{margin-left:0}
.fs-album-tools>button{border-radius:20px;padding:8px 16px;font-size:13px}
.fs-album-tools>button:not(.primary){border-color:transparent;background:transparent;color:#3f4d60}
.fs-album-tools>button:not(.primary):hover{background:#eef1f5}
.fs-album-title{font-size:48px;font-weight:500;color:var(--accent);line-height:1.15;margin:0 0 10px}
.fs-album-meta{font-size:14px;font-weight:600;color:#38475a;margin:0}
.fs-album-sub{font-size:13px;color:#5d6b7e;margin:0 0 10px}
.fs-faces{display:flex;gap:6px;align-items:center}
.fs-face-list{display:flex;gap:4px;border:0;background:transparent;padding:0;border-radius:20px}
.fs-face-list:hover{background:transparent;filter:brightness(.95)}
.fs-owner{background:#f0b429;color:#fff}
.fs-album-page .fs-days{padding:0 24px}
.fs-album-page>.fs-head{padding:0 24px}
.fs-faces .avatar.invited{opacity:.55}
.fs-invite{border:1px dashed #9aa6b5;background:#fff;color:#4a5668;cursor:pointer}
.fs-more{position:relative}
.fs-more>summary{list-style:none;cursor:pointer;padding:5px 12px;border-radius:16px;font-size:16px;color:#3f4d60}
.fs-more>summary::-webkit-details-marker{display:none}
.fs-more>summary:hover{background:#eef1f5}
.fs-menu{position:absolute;right:0;top:34px;z-index:5;display:flex;flex-direction:column;min-width:170px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 30px #0f233533;padding:6px}
.fs-menu button{text-align:left;border:0;background:transparent}
.fs-menu button:hover{background:#f2f5f8}
.fs-toolbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.fs-sharing{display:grid;gap:20px}
.fs-sharing section>button{margin-top:8px}
.fs-sharing h3,.fs-photo section>h3,.fs-dialog h3{font-size:12px;color:#5f6d80;margin:0 0 8px;text-transform:uppercase;letter-spacing:.05em}
.fs-people{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.fs-person{display:flex;align-items:center;gap:10px;font-size:12px}
.fs-person>div{min-width:0;flex:1}.fs-person small{font-size:11px}
.fs-row-actions{display:flex;gap:2px}.fs-row-actions button{font-size:11px;padding:3px 7px}
.fs-role{border:1px solid var(--line)!important;border-radius:14px}
.fs-link-icon{background:#fff4dc;color:#8a5b00}
.fs-cards{display:grid;gap:12px;padding:0 22px 24px}
.fs-pane>.fs-card{margin:0 22px}
.fs-card{border:1px solid var(--line);border-radius:12px;padding:16px 18px;background:#fff;display:flex;flex-direction:column;gap:6px}
.fs-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.fs-card-head h3{font-size:14px}
.fs-card blockquote{margin:6px 0;padding:8px 12px;border-left:3px solid var(--accent);background:#f7faf9;font-size:13px;white-space:pre-wrap}
.fs-card.request.pending{border-color:#f0d9a8;box-shadow:0 2px 10px #c4912a14}
.fs-card time{font-size:11px;color:var(--muted);white-space:nowrap}
.fs-card p{font-size:13px}
.fs-grid.small .fs-chip{flex-basis:100%}
.fs-chip{display:inline-block;font-size:11px;background:#f1f3f6;border-radius:6px;padding:4px 8px}
.fs-chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.fs-filter-chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;background:var(--soft);color:var(--accent);border-radius:16px;padding:4px 6px 4px 12px}
.fs-list{margin:4px 0;padding-left:18px;font-size:12px;display:grid;gap:3px}
.fs-meter{display:flex;height:12px;border-radius:7px;background:#e8ecef;overflow:hidden;margin:6px 0}
.fs-meter .used{background:var(--accent)}.fs-meter .trash{background:#e0a33b}
.fs-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:8px 0}
.fs-stats div{background:#f7f9fa;border-radius:8px;padding:8px 10px}.fs-stats strong{font-size:13px}
.fs-usage{border-collapse:collapse;font-size:12px;width:100%;max-width:560px}
.fs-usage th,.fs-usage td{text-align:right;padding:5px 10px;border-bottom:1px solid var(--line)}
.fs-usage th:first-child{text-align:left}
.fs-compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,320px));justify-content:center;gap:16px;padding:0 22px 24px}
.fs-compare-copy{display:flex;flex-direction:column;gap:4px;font-size:12px;border:1px solid var(--line);border-radius:12px;padding:10px 12px 12px}
.fs-compare-copy .fs-media{position:relative;aspect-ratio:4/3;border-radius:8px;margin-bottom:4px}
.fs-compare-copy .metadata-line{padding:6px 0;grid-template-columns:70px minmax(0,1fr)}
.fs-compare-intro{max-width:980px;margin:0 auto 10px;padding:0 22px;font-size:13px;color:#38475a}
.fs-pager{display:flex;align-items:center;justify-content:center;gap:12px;padding:4px 22px 14px;font-size:13px}
.fs-photo{padding:18px 22px 40px!important}
.fs-photo h2{font-size:19px;margin-top:4px}
.fs-photo section{margin-top:20px}
.fs-actions{gap:4px}
.fs-when{color:#5d6b7e;font-size:13px;margin-top:4px}
.fs-details .fs-detail-line{display:flex;gap:12px;align-items:flex-start;margin:8px 0;font-size:13px}
.fs-detail-line>div{display:flex;flex-direction:column;min-width:0}
.fs-detail-line strong{font-weight:500;overflow-wrap:anywhere}.fs-detail-line small{font-size:12px;color:#5d6b7e}
.fs-icon{width:20px;text-align:center;color:#5d6b7e;font-size:15px}
.fs-warning{margin-top:12px;padding:10px 12px;border-radius:8px;background:#fff6e5;color:#7a5200;font-size:12px}
.fs-people-tags{align-items:center}
.fs-people-tags .tag{font-size:12px;display:inline-flex;align-items:center;gap:4px}
.fs-people-tags select{width:auto;padding:4px 8px;font-size:12px;border-radius:6px}
.fs-x{border:0;background:transparent;padding:0 2px;color:inherit;font-size:13px;line-height:1}
.fs-versions{list-style:none;padding:0;margin:0;display:grid;gap:6px;font-size:12px}
.fs-versions li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;border-radius:8px;background:#f7f9fa}
.fs-versions li.current{background:var(--soft);box-shadow:inset 0 0 0 2px var(--accent)}
.fs-versions li span:nth-child(2){flex:1}
.fs-thumb{position:relative;width:48px;height:48px;flex:0 0 48px;border-radius:6px;overflow:hidden}
.fs-versions button{font-size:11px;padding:2px 7px}
.fs-link{border:0;background:transparent;padding:0;color:var(--accent);font-weight:600}
.fs-appears{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.fs-album-row{display:flex;gap:10px;align-items:center;text-align:left;font-weight:400;color:inherit}
.fs-album-row .fs-media.small{width:40px;height:40px;flex-basis:40px;border-radius:6px}
.fs-album-row span{display:flex;flex-direction:column}.fs-album-row strong{font-size:13px;color:#1f2b3a}.fs-album-row small{font-size:11px;color:#5d6b7e}
.fs-surface{display:flex;flex-direction:column;padding:8px 10px;border-radius:8px;background:#f7f9fa;margin:6px 0;font-size:12px}
.fs-exposure p{font-size:13px;margin:4px 0}
.fs-history summary{cursor:pointer;font-size:12px;color:#5f6d80;margin-top:22px}
.fs-earlier summary{cursor:pointer;font-size:13px;font-weight:600;color:#38475a;padding:6px 0}
.fs-cards.nested{padding:8px 0 0}
.fs-choices{display:grid;gap:4px}
.fs-choices h3{margin:10px 0 2px}
.fs-choice{display:flex;gap:12px;align-items:center;text-align:left;border:0;background:transparent;padding:6px 8px;border-radius:8px}
.fs-choice:hover{background:#f2f5f8}
.fs-choice .fs-media{position:relative;inset:auto;width:40px;height:40px;flex:0 0 40px;border-radius:6px;aspect-ratio:auto;margin:0}
.fs-choice-text{display:flex;flex-direction:column}.fs-choice small{font-size:11px;color:#5d6b7e}
.fs-plus{font-size:20px;color:var(--accent)!important}
.fs-dialog.wide{max-width:820px}
/* Forms open as Immich's do: a narrow card with the title over a rule and the two buttons sharing the bottom row. */
dialog.fs-dialog.fs-form{width:416px;max-width:calc(100vw - 24px)}
dialog.fs-dialog.fs-form>h2{border-bottom:1px solid var(--line);padding-bottom:14px}
dialog.fs-dialog.fs-form .form-actions{display:flex;gap:8px}
dialog.fs-dialog.fs-form .form-actions>button{flex:1}
dialog.fs-picker{max-width:none;max-height:none;width:100vw;height:100vh;margin:0;border:0;border-radius:0;padding:0;display:flex;flex-direction:column;overflow:hidden}
dialog.fs-picker>h2{font-size:20px;margin:0;padding:0 220px 0 24px;height:64px;display:flex;align-items:center;flex:0 0 auto}
dialog.fs-picker>.form-actions{position:absolute;top:12px;right:20px;margin:0}
dialog.fs-picker>.form-error{padding:0 24px}
dialog.fs-picker>.fs-dialog-body{flex:1;min-height:0;overflow:auto;gap:10px}
.fs-picker-tools{display:flex;align-items:center;gap:14px;padding:0 24px}
.fs-picker-tools input{max-width:420px;border-radius:20px;background:#eef1f5;border:0}
.fs-picker-count{white-space:nowrap}
.fs-picker-grid .fs-days{padding:4px 24px 24px}
.fs-dialog-body{display:flex;flex-direction:column;gap:6px}
.fs-dialog .fs-media.large{max-height:260px}
.fs-check-line{display:flex;gap:8px;align-items:flex-start;font-size:13px}
.fs-check-line input{width:auto;margin-top:3px}
.fs-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fs-presets{display:flex;flex-wrap:wrap;gap:6px;margin:-2px 0 6px}
.fs-preset{font-size:12px;padding:3px 10px;border-radius:14px;border:1px solid var(--accent);color:var(--accent);background:#fff}
.fs-preset[aria-pressed=true]{background:var(--soft)}
.fs-empty-card{margin:20px auto;max-width:480px;background:#f7f8fa;border-radius:20px;padding:34px 24px!important;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
.fs-empty-art{font-size:46px;color:#a3adb9;line-height:1}
body[data-app=fernshelf] #status{display:none}
body[data-app=fernshelf] .fs-storage-page{max-width:820px;margin:0 auto;width:100%}
body.fs-full[data-app=fernshelf] .app-main{display:flow-root}
body[data-app=fernshelf] #status.fs-show,body[data-app=fernshelf] #status[data-error=true]{display:flex;align-items:center;gap:8px;margin:12px 28px 0;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:600;background:#e3f4ea;color:#1f6b3f;border:1px solid #bfe3cc}
body[data-app=fernshelf] #status.fs-show::before{content:"✓"}
/* A confirmation floats as a toast over the page (as Immich's notifications do), at the foot of the window where it
   covers no control; it takes no clicks. */
body[data-app=fernshelf] #status.fs-show:not([data-error=true]){position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:60;margin:0;max-width:min(360px,calc(100vw - 32px));box-shadow:0 6px 20px #0003;pointer-events:none}
.fs-glyph{width:1em;height:1em;vertical-align:-.15em;flex-shrink:0}
.fs-icon-button .fs-glyph,.fs-album-tools summary .fs-glyph{width:22px;height:22px}
.fs-album-tools .fs-icon-button,.fs-album-tools summary{border:0;background:transparent;color:#1f2b3a;width:42px;height:42px;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center}
.fs-album-tools .fs-icon-button:hover,.fs-album-tools summary:hover{background:#e3e7ec}
.fs-album-back,.fs-album-refresh{display:inline-flex;align-items:center;justify-content:center;color:#1f2b3a}
.fs-heart .fs-glyph{width:18px;height:18px;filter:drop-shadow(0 1px 2px #0009)}
.fs-check .fs-glyph{width:14px;height:14px;vertical-align:-1px}
.fs-badge.stack,.fs-badge.video{display:inline-flex;align-items:center;gap:3px}
.fs-badge.stack .fs-glyph,.fs-badge.video .fs-glyph{width:14px;height:14px;filter:drop-shadow(0 1px 2px #000c)}
body[data-app=fernshelf] #status[data-error=true]{background:#fde8e6;color:#a2392d;border-color:#f4c7c1}
body[data-app=fernshelf] #status[data-error=true]::before{content:"!";font-weight:800}
body[data-app=fernshelf] dialog.fs-viewer #status{position:absolute;top:60px;left:50%;transform:translateX(-50%);z-index:5;margin:0;max-width:min(560px,calc(100% - 32px));box-shadow:0 6px 24px #0006}
.fs-glyph{width:22px;height:22px;opacity:.75}
.fs-media.small .fs-glyph{width:12px;height:12px}
dialog.fs-viewer{max-width:none;max-height:none;width:100vw;height:100vh;margin:0;padding:0;border:0;border-radius:0;background:#000;display:flex;overflow:hidden}
dialog.fs-viewer::backdrop{background:#000}
.fs-vmain{position:relative;flex:1;min-width:0;display:flex;align-items:center;justify-content:center}
.fs-stage{position:absolute;inset:56px 60px 16px}
.fs-stage .fs-media.large{position:absolute;inset:0;aspect-ratio:auto;margin:0;border-radius:0;background:#000;color:#8a96a6}
.fs-stage{container-type:size}
.fs-stage .fs-media.large{display:flex;align-items:center;justify-content:center}
.fs-stage .fs-media.large:not(.natural) img{width:min(100cqw,calc(100cqh * var(--a,1)),var(--nw,100cqw));height:min(100cqh,calc(100cqw / var(--a,1)),var(--nh,100cqh));max-width:none;max-height:none;flex:none;background:#000}
.fs-vtop{position:absolute;left:0;right:0;top:0;height:56px;display:flex;align-items:center;gap:10px;padding:0 10px;color:#fff;z-index:2}
/* As Immich's viewer: a dark shade behind the top bar, so its title and buttons read on any photo. */
.fs-vtop::before{content:'';position:absolute;left:0;right:0;top:0;height:110px;background:linear-gradient(rgba(0,0,0,0.65) 0px,rgba(0,0,0,0.6) 56px,rgba(0,0,0,0) 110px);pointer-events:none;z-index:-1}
.fs-vtitle{flex:1;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.85}
.fs-vbtn{border:0;background:transparent;color:#fff;font-size:22px;width:42px;height:42px;border-radius:50%;padding:0;line-height:1}
.fs-vbtn:hover{background:#ffffff22}
.fs-vbtn:disabled{opacity:.25}
.fs-back{border:2px solid #fff}
.fs-vactions{display:flex;align-items:center;gap:6px}
.fs-vactions .fs-vbtn{display:inline-flex;align-items:center;justify-content:center;margin:0;border:0;background:transparent;color:#fff!important;cursor:pointer;transition:none}
.fs-vactions .fs-vbtn .fs-glyph{width:22px;height:22px;opacity:1}
.fs-vmore>summary.fs-vbtn{list-style:none}
.fs-vactions .fs-vbtn:hover,.fs-vmore>summary.fs-vbtn:hover{background:#ffffff22}
.fs-vmore .fs-menu{right:0;top:46px;color:#1f2b3a}
/* As Immich's viewer: the photo is fitted to the whole area, under the buttons drawn over it. */
dialog.fs-viewer .fs-stage,dialog.fs-viewer.has-strip .fs-stage{inset:0}
.fs-prev,.fs-next{position:absolute;top:50%;transform:translateY(-50%);font-size:36px;z-index:2}
.fs-prev{left:8px}.fs-next{right:8px}
dialog.fs-viewer.has-strip .fs-stage{bottom:88px}
.fs-strip{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;z-index:2;max-width:calc(100% - 24px);overflow-x:auto}
.fs-strip:empty{display:none}
.fs-strip-thumb{position:relative;width:64px;height:64px;flex:0 0 64px;padding:0;border:2px solid transparent;border-radius:6px;overflow:hidden;background:#1b2229}
.fs-strip-thumb:hover{background:#1b2229;border-color:#ffffff88}
.fs-strip-thumb[aria-pressed=true]{border-color:#fff}
.fs-strip-thumb .fs-media{background:#1b2229}
.fs-strip-cover{position:absolute;left:3px;bottom:2px;font-size:9px;font-weight:700;color:#fff;text-shadow:0 1px 2px #000}
dialog.fs-viewer .detail{width:380px;flex:0 0 380px;background:#fff;overflow:auto;height:100vh}
/* The info column scrolls, so its More menu opens towards the column's inside rather than past its left edge. */
dialog.fs-viewer .detail .fs-menu{right:auto;left:0}
dialog.fs-viewer.no-info .detail{display:none}
dialog.fs-viewer .fs-photo>.fs-media.large{display:none}
@media(max-width:1150px){body[data-app=fernshelf] .app-shell{grid-template-columns:220px minmax(0,1fr)}body[data-app=fernshelf] .toolbar .brand{flex-basis:196px}}
@media(max-width:760px){
body[data-app=fernshelf]{--row:118px}
body[data-app=fernshelf] .sidebar{position:fixed;left:0;top:0;bottom:0;width:270px;height:auto;z-index:20;transform:translateX(-105%);transition:transform .18s;overflow:auto;padding:16px 14px;border-right:1px solid var(--line);box-shadow:0 0 40px #0003}
body.fs-drawer[data-app=fernshelf] .sidebar{transform:none}
body[data-app=fernshelf] .sidebar nav{flex-direction:column;overflow:visible}
body[data-app=fernshelf] .sidebar nav button{white-space:normal;font-size:13px;padding:9px 13px;margin-left:0;border-radius:22px}
body[data-app=fernshelf] .sidebar nav .fs-nav-album{padding:5px 10px 5px 30px}
body[data-app=fernshelf] .sidebar>.actions{flex-direction:column}
body[data-app=fernshelf] .sidebar-foot{display:flex}
.fs-scrim{display:none}
body.fs-drawer .fs-scrim{display:block;position:fixed;inset:0;background:#20314d55;z-index:19}
body[data-app=fernshelf] .app-shell>.toolbar{height:58px;padding:8px 10px;gap:6px}
body[data-app=fernshelf] .workspace{min-height:0}
.fs-menu-button{display:inline-grid;place-items:center;margin-left:0}
body[data-app=fernshelf] .toolbar .brand{flex:0 0 auto;padding:0}
body[data-app=fernshelf] .toolbar .brand h1{display:none}
body[data-app=fernshelf] .toolbar .brand-mark{width:28px;height:28px;font-size:18px}
.fs-search{padding:0 4px 0 10px}
.fs-search input{font-size:13px;padding:9px 2px!important;min-width:0}
.fs-filter-button{padding:6px 8px;font-size:0!important}.fs-filter-button::before{content:'⚲';font-size:15px}
.fs-me{width:32px;height:32px}
body[data-app=fernshelf] #records{max-height:none;overflow:visible}
body[data-app=fernshelf] .workspace>.detail{display:none}
body[data-app=fernshelf] .collection{border-bottom:0}
.fs-days{padding:0 4px;gap:10px 4px}.fs-day-tiles{gap:2px}
.fs-grid-rail{grid-template-columns:minmax(0,1fr)}.fs-rail{display:none}
.fs-head,.fs-album-head,.fs-cards,.fs-albums{padding-left:12px;padding-right:12px}
.fs-album-page .fs-days,.fs-album-page>.fs-head{padding:0 4px}
.fs-album-bar{margin:0 -8px 8px;height:56px}
.fs-album-tools>button{padding:7px 12px}
.fs-pane>.fs-card{margin:0 12px}
.fs-albums{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.fs-album-title{font-size:32px}
.fs-month{padding:12px 12px 6px}
.fs-photo{padding:16px 16px 30px!important}
.fs-stage{inset:56px 0 10px}
.fs-prev,.fs-next{font-size:30px}
dialog.fs-viewer .detail{position:absolute;inset:0;width:auto;height:auto;z-index:3}
.fs-strip-thumb{width:52px;height:52px;flex-basis:52px}
dialog.fs-viewer.has-strip .fs-stage{bottom:74px}
dialog.fs-viewer:not(.no-info) .fs-vtop{z-index:4;background:#fff;color:#1f2b3a}
dialog.fs-viewer:not(.no-info) .fs-vtop .fs-vbtn{color:#1f2b3a;border-color:#1f2b3a}
dialog.fs-viewer:not(.no-info) .detail{top:56px}
dialog.fs-viewer:not(.no-info) .fs-stage,dialog.fs-viewer:not(.no-info) .fs-prev,dialog.fs-viewer:not(.no-info) .fs-next,dialog.fs-viewer:not(.no-info) .fs-strip{visibility:hidden}
}
/* The timeline as the reference product draws it: no page heading over Photos, rows of about the same
   height as there, filling the width. */
@media(min-width:761px){body[data-app=fernshelf]{--row:235px}.fs-grid.small{--row:72px}}
body[data-section=photos]:not(.fs-search-page) .collection-head,body[data-section=photos]:not(.fs-search-page) .fs-head>p.muted{display:none}
body[data-section=photos]:not(.fs-search-page) #records{padding-top:12px}
body[data-section=photos]:not(.fs-search-page) .fs-pane{position:relative}
body[data-section=photos]:not(.fs-search-page) .fs-pane:not(.picking)>.fs-head{position:absolute;top:0;right:52px;padding:0;z-index:2}
/* Selecting: the bar with the count and the actions takes the place of the top bar (the top bar is not drawn
   under it, as on Immich, where the selection bar replaces the navigation bar). */
body[data-app=fernshelf]:has(.fs-pane.picking) .app-shell>.toolbar{visibility:hidden}
.picking .fs-bulk{position:fixed;top:8px;left:8px;right:8px;height:64px;z-index:15;background:#eef1f5;border-radius:32px;padding:0 20px;flex-wrap:nowrap;gap:8px;box-shadow:0 1px 3px #0002;flex-basis:auto}
.picking .fs-bulk strong{font-size:18px;font-weight:500;color:var(--accent);margin-right:auto}
.picking .fs-bulk button{border:0;background:transparent;border-radius:20px;padding:9px 14px;font-size:13px}
.picking .fs-bulk button:hover{background:#e1e6ed}
.picking .fs-bulk .fs-close{font-size:22px;width:44px;height:44px;padding:0;border-radius:50%}
/* The album chooser is a narrow dialog whose list scrolls inside it. */
dialog.fs-chooser{width:416px;max-width:calc(100vw - 32px);padding:0;border-radius:20px;overflow:hidden;max-height:min(564px,calc(100vh - 40px));display:flex;flex-direction:column}
dialog.fs-chooser>h2{font-size:20px;font-weight:500;margin:0;padding:22px 24px 16px;border-bottom:1px solid var(--line)}
dialog.fs-chooser>.fs-dialog-body{flex:1;min-height:0;overflow:auto;padding:12px 20px 8px}
dialog.fs-chooser>.form-error,dialog.fs-chooser>.form-actions{margin:0;padding:6px 20px}
dialog.fs-chooser>.form-actions{border-top:1px solid var(--line);padding:10px 20px}
dialog.fs-chooser input[type=search]{border:0;border-bottom:2px solid var(--accent);border-radius:0;font-size:18px;padding:10px 4px;background:transparent}
dialog.fs-chooser .fs-choice{padding:10px 8px;gap:16px}
dialog.fs-chooser .fs-choice .fs-media{width:64px;height:64px;flex-basis:64px;border-radius:12px}
dialog.fs-chooser .fs-choice strong{font-size:15px;font-weight:500}dialog.fs-chooser .fs-choice small{font-size:13px}
dialog.fs-chooser .fs-choices h3{font-size:11px;margin:10px 8px 2px}
/* Search filters open as a panel under the search box, not as a dialog in the middle of the window. */
dialog.fs-dropdown{margin:0;position:fixed;inset:auto;max-height:calc(100vh - 24px);overflow:auto;border-radius:24px;padding:20px 22px 16px;box-shadow:0 10px 30px #0f233533}
dialog.fs-dropdown::backdrop{background:transparent;backdrop-filter:none}
dialog.fs-chooser::backdrop{background:#1f2b3a66;backdrop-filter:none}
dialog.fs-dropdown>h2{font-size:15px;font-weight:500;margin:0 0 10px}
dialog.fs-dropdown .fs-dialog-body{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px}
dialog.fs-dropdown .fs-dialog-body>.fs-two{grid-column:span 1}
dialog.fs-dropdown .fs-dialog-body>p{grid-column:1/-1}
dialog.fs-dropdown .fs-check-line{align-self:center;border:1px solid #9aa6b5;border-radius:18px;padding:7px 14px;width:max-content}
dialog.fs-dropdown .form-actions{border-top:1px solid var(--line);margin-top:12px;padding-top:12px}
dialog.fs-dropdown .form-actions button{border-radius:20px}
/* Search results take the whole window, as on the reference product: a bar with a back arrow and the
   search box, the active filters centred under it, and the results across the width. */
.fs-search-back{display:none}
body.fs-search-page[data-app=fernshelf] .app-shell{grid-template-columns:minmax(0,1fr)}
body.fs-search-page[data-app=fernshelf] .sidebar{display:none}
body.fs-search-page[data-app=fernshelf] .app-shell>.toolbar{margin:8px;height:68px;border-radius:34px;background:#f3f4f6;border:0;top:8px;padding:0 16px}
body.fs-search-page[data-app=fernshelf] .toolbar .brand,body.fs-search-page[data-app=fernshelf] .fs-me,body.fs-search-page[data-app=fernshelf] .fs-bell{display:none}
body.fs-search-page .fs-search-back{display:inline-grid;place-items:center;margin-left:0;font-size:22px!important}
body.fs-search-page .fs-search{margin:0 auto;max-width:664px;background:#e6e9ee}
body.fs-search-page[data-app=fernshelf] .collection-head{display:none}
body.fs-search-page .fs-head{justify-content:center}
body.fs-search-page .fs-chips{justify-content:center}
body.fs-search-page .fs-days{padding:0 16px}
/* An album page has its tools in one rounded bar across the top of the window. */
.fs-album-bar{position:sticky;top:8px;z-index:6;margin:8px -16px 28px;height:64px;padding:0 10px;border-radius:32px;background:#f3f4f6}
.fs-album-tools>button:not(.primary):hover,.fs-album-back:hover{background:#e3e7ec}
/* The viewer's info column has its own header with a close button, as on the reference product. */
.fs-info-head{position:absolute;top:0;right:0;width:360px;height:64px;display:flex;align-items:center;gap:14px;padding:0 16px;background:#fff;z-index:3;font-size:20px;color:#1f2b3a}
.fs-info-head button{border:0;background:transparent;font-size:22px;width:40px;height:40px;border-radius:50%;padding:0;color:#1f2b3a}
.fs-info-head button:hover{background:#eef1f5}
dialog.fs-viewer .detail{width:360px;flex:0 0 360px;padding-top:64px}
dialog.fs-viewer.no-info .fs-info-head{display:none}
@media(max-width:760px){
.picking .fs-bulk{top:4px;left:4px;right:4px;height:52px;padding:0 8px;overflow-x:auto}
.picking .fs-bulk strong{font-size:15px}
dialog.fs-dropdown .fs-dialog-body{grid-template-columns:minmax(0,1fr)}
body.fs-search-page[data-app=fernshelf] .app-shell>.toolbar{margin:4px;height:56px;padding:0 6px}
.fs-album-bar{margin:4px -8px 16px;height:56px}
body[data-app=fernshelf]{--row:106px}
/* A day block is at least as wide as its date heading, so a short day never cuts its heading off. */
.fs-day{min-width:min(100%,132px)}
/* On a phone the info panel takes 360 px at the right, as Immich's does: its "✕ Info" heading is part of
   the panel and scrolls with it, and the photo is fitted into what is left at the left, under the back button. */
dialog.fs-viewer:not(.no-info){display:grid;grid-template-columns:minmax(0,1fr) min(360px,100%);grid-template-rows:auto minmax(0,1fr);background:#fff}
dialog.fs-viewer:not(.no-info) .fs-vmain{grid-column:1;grid-row:1/3;background:#000;z-index:4;overflow:visible}
dialog.fs-viewer:not(.no-info) .fs-info-head{position:static;grid-column:2;grid-row:1;width:auto;height:56px;padding:0 12px 0 40px;background:transparent;box-shadow:none}
dialog.fs-viewer:not(.no-info) .detail{position:static;grid-column:2;grid-row:2;width:auto;height:auto;min-height:0;padding-top:0;overflow:auto}
dialog.fs-viewer:not(.no-info) .fs-vtop{background:transparent;color:#fff;overflow:visible}
dialog.fs-viewer:not(.no-info) .fs-vtop .fs-vbtn{color:#fff;border-color:#fff;background:#0006}
/* With the info panel open the photo's column is a sliver: the panel covers the toolbar, as on Immich's phone viewer. */
dialog.fs-viewer:not(.no-info) .fs-vtitle,dialog.fs-viewer:not(.no-info) .fs-vactions{display:none}
.fs-vtitle{display:none}
dialog.fs-viewer:not(.no-info) .fs-stage{visibility:visible;inset:0}
/* A phone album page is the title, its dates and count and the photos, as Immich's: who is in the album
   is in the Share sheet and who added a photo in that photo's details. */
.fs-album-page .fs-faces{display:none}
}
/* The clear layer that takes the second click of a double click after something opened or closed under the pointer. */
.fs-shield{position:fixed;inset:0;z-index:2147483647;background:transparent}
.fs-progress{width:120px;height:6px;flex:0 0 auto}
.fs-bulk-note{font-size:12px;font-weight:600;color:#a2392d;background:#fde8e6;border-radius:12px;padding:4px 10px;min-width:0;overflow:hidden;text-overflow:ellipsis}
.picking .fs-bulk .fs-bulk-note{white-space:normal;max-height:44px;overflow:auto}
.fs-field-error{display:block;color:#a2392d!important;font-size:12px;font-weight:600;margin-top:4px}
input[aria-invalid=true]{border-color:#b4473a!important;box-shadow:0 0 0 1px #b4473a}
.fs-refresh-now{margin-left:8px;padding:3px 12px;font-size:12px;border-radius:14px;pointer-events:auto}
@media(max-width:760px){body[data-app=fernshelf] .toolbar .brand-mark{display:none}.fs-icon-button{width:36px;height:36px}}
/* As Immich's album page: the title, its dates and item count, the members' faces only once it is shared, and day
   headings with the date alone (the place is in each photo's details). */
.fs-album-page .fs-album-sub,.fs-album-page .fs-faces.private,.fs-album-page .fs-day-head small{display:none}
`;
function addStyles(){
 const sheet=[...document.styleSheets].find(s=>s.href&&new URL(s.href).pathname==='/shared/style.css');
 if(!sheet)return;
 // Split top-level rules; @media blocks keep their nested rules.
 let depth=0,start=0;
 for(let i=0;i<RULES.length;i++){const c=RULES[i];if(c==='{')depth++;else if(c==='}'){depth--;if(depth===0){sheet.insertRule(RULES.slice(start,i+1).trim(),sheet.cssRules.length);start=i+1;}}}
}
addStyles();
// ---------- routes ----------
// Every view has its own address, as on the reference product (#/photos, #/albums, #/albums/<id>,
// #/sharing, #/utilities/duplicates, #/trash …), and an open photo adds /photos/<id> to it. Moving
// between views adds a history entry, so the browser's back and forward buttons step through them;
// a reload or a direct visit to an address opens that view (and that photo).
const ROUTES={photos:'photos',favorites:'favorites',albums:'albums',sharing:'sharing',requests:'requests',storage:'storage',duplicates:'utilities/duplicates',activity:'activity',archive:'archive',trash:'trash'};
const routeOf=s=>s.startsWith('album:')?'albums/'+s.slice(6):ROUTES[s]||'photos';
function parseRoute(hash){
 const h=(hash||'').replace(/^#\/?/,'');if(!h||/^access=/.test(h))return null;
 const only=h.match(/^photos\/([A-Za-z0-9_-]+)$/);if(only)return {section:'photos',photo:only[1]};
 const m=h.match(/^(.*?)(?:\/photos\/([A-Za-z0-9_-]+))?$/),path=m[1]||'photos';
 const album=path.match(/^albums\/([A-Za-z0-9_-]+)$/);
 const section=album?'album:'+album[1]:Object.keys(ROUTES).find(k=>ROUTES[k]===path);
 return section?{section,photo:m[2]||null}:null;
}
const wanted=parseRoute(location.hash);
let routeReady=false,fromHistory=false,openOnLoad=wanted?.photo||null;
if(wanted)try{sessionStorage.setItem('fernshelf-section',wanted.section);}catch{}
const addressFor=(s,photo)=>'#/'+routeOf(s)+(photo?(routeOf(s)==='photos'?'/':'/photos/')+photo:'');
function address(s,photo=null){
 const next=addressFor(s,photo);
 if(location.hash===next)return;
 if(!routeReady||fromHistory)history.replaceState(null,'',next);else history.pushState(null,'',next);
}
window.addEventListener('popstate',()=>{
 dropToast();
 const r=parseRoute(location.hash)||{section:'photos',photo:null};
 fromHistory=true;
 // An address that names no view is read as Photos and written as such.
 if(!parseRoute(location.hash))history.replaceState(null,'',addressFor(r.section));
 const done=()=>{fromHistory=false;};
 const go=r.section===ui.section?Promise.resolve():(closeViewer(),picking=false,chosen.clear(),ui.navigate(r.section));
 go.then(()=>{if(r.photo){if(!viewer||viewer.id!==r.photo)return openViewer(r.photo);}else closeViewer();}).catch(fail).finally(done);
});
// The page declares an icon so that browsers do not ask the Host for /favicon.ico (which it answers
// 404). The Host's content policy allows images only from the page itself or blob: URLs (a data: URL
// is refused), so the icon is an empty blob.
document.head.append(Object.assign(document.createElement('link'),{rel:'icon',href:URL.createObjectURL(new Blob([],{type:'image/png'}))}));
// The shared mount keeps its ui handle in a closure and passes it to load() on every refresh,
// before anything is rendered; the module-level helpers use that handle.
const load=config.load;
config.load=u=>{ui=u;return load(u);};
mount(config);
