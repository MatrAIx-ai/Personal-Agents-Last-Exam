// ---- Shared widgets ---------------------------------------------------------------------------------------
// Controls several parts draw: page titles, drawings, round icon buttons, menus, stars and the heart. Every one keeps
// the page's rules: an opener runs one action at a time (button()), one menu is open at a time and closes on Escape
// (focus back on its opener) or a press elsewhere, a toggle that writes shows its new state at once, counts every
// press and goes back to what was saved when its write is refused. recipeCard(r,ui) is in 10-recipes-home.js.
// The drawings above the page titles (Members, Shopping Lists, Pantry, Timeline), as Mealie heads those pages.
const illustration=name=>el('img',{class:'pw-illus',src:'/illustrations/'+name+'.svg',alt:'',width:'240',height:'150'});
// ---- Shopping list -----------------------------------------------------------------------------------
// A page title as Mealie draws one: a round picture, the title, a line under it, a divider.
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
// A round icon button (Mealie's round buttons): the icon, its name as tooltip and accessible name; presses go through
// button(), so an action still running ignores further presses.
const roundButton=(name,label,onclick,extra={})=>button(icon(name),onclick,{...extra,class:'pw-round'+(extra.class?' '+extra.class:''),title:label,'aria-label':label});
// A menu behind an icon button (Mealie's kebab and sort menus). items: an array, or a function giving one when the menu
// opens, of {label, icon, go, disabled, reason} (falsy entries skipped); go runs after the menu closed, its error is
// shown as the page's error. One menu of this kind is open at a time; the drawer's Create menu closes when one opens.
let openKebab=null;
function closeKebab(focusBack){
 if(!openKebab)return;const {menu,opener}=openKebab;openKebab=null;menu.remove();opener.setAttribute('aria-expanded','false');if(focusBack)opener.focus();
}
function kebab(items,{label='More actions',iconName='dots-vertical',cls=''}={}){
 const wrap=el('div',{class:'pw-kebab'+(cls?' '+cls:'')});
 const opener=el('button',{type:'button',class:'pw-round','aria-haspopup':'menu','aria-expanded':'false',title:label,'aria-label':label},icon(iconName));
 opener.addEventListener('click',e=>{
  e.stopPropagation();const was=openKebab?.opener===opener;closeKebab();closeMenu();if(was)return;
  const entries=(typeof items==='function'?items():items).filter(Boolean);
  const menu=el('div',{class:'pw-kmenu',role:'menu','aria-label':label},entries.map(it=>{
   const b=el('button',{type:'button',role:'menuitem',disabled:!!it.disabled,title:it.disabled&&it.reason||null},it.icon?icon(it.icon):null,el('span',{},it.label));
   b.addEventListener('click',ev=>{ev.stopPropagation();closeKebab();Promise.resolve().then(()=>it.go()).catch(err=>UI.error(err));});return b;}));
  wrap.append(menu);opener.setAttribute('aria-expanded','true');openKebab={menu,opener};
  menu.querySelector('button:not([disabled])')?.focus({preventScroll:true});
 });
 wrap.append(opener);return wrap;
}
document.addEventListener('click',e=>{if(openKebab&&!openKebab.menu.contains(e.target)&&!openKebab.opener.contains(e.target))closeKebab();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openKebab){e.preventDefault();e.stopPropagation();closeKebab(true);}},true);
// An optimistic control that writes: show(value) draws a value; press(step) computes the next value from the one shown
// (step(shown)), shows it at once and calls save(next, before), which returns a promise (normally write(...)). Every
// press counts and is sent in order; when a save is refused and no later press is waiting, the last saved value is
// drawn again (the error stays in the status line).
function optimistic(value,show,save){
 let saved=value,shown=value,waiting=0;show(value);
 return step=>{const before=shown,next=step(shown);shown=next;show(next);waiting++;
  Promise.resolve().then(()=>save(next,before)).then(()=>{saved=next;},()=>{if(waiting===1){shown=saved;show(saved);}}).finally(()=>{waiting--;});};
}
// Five stars (Mealie's rating). Without onRate a picture of the value (average: halves shown, as Mealie's averages);
// with onRate five buttons "Rate n stars": a press on another star rates it, a press on the star already rated clears
// the rating (onRate(null)). onRate(next, before) returns the write's promise.
// The shared client disables every button of the record pane while a write or a read runs. A toggle that counts every
// press (stars, heart) must stay pressable then, so that a second press during the first write is counted and sent
// after it (optimistic() queues it); these buttons are therefore never left disabled by the client.
function countsEveryPress(node){
 const free=()=>{for(const b of node.querySelectorAll('button'))if(b.disabled)b.disabled=false;if(node.disabled)node.disabled=false;};
 new MutationObserver(free).observe(node,{attributes:true,attributeFilter:['disabled'],subtree:true});return node;
}
const starName=(i,v)=>v!=null&&v>=i+1?'star':v!=null&&v>=i+0.5?'star-half-full':'star-outline';
function stars(value,{onRate,average=false,size=18,label='Rating'}={}){
 if(!onRate){const v=value==null?null:average?Math.round(value*2)/2:Math.round(value);
  return el('span',{class:'pw-stars',role:'img','aria-label':v==null?label+': not rated':label+': '+v+' of 5'},[0,1,2,3,4].map(i=>icon(starName(i,v),{size})));}
 const box=el('span',{class:'pw-stars pw-rate',role:'group','aria-label':label});
 const buttons=[1,2,3,4,5].map(n=>el('button',{type:'button',class:'pw-star','aria-label':'Rate '+n+(n===1?' star':' stars')}));
 box.append(...buttons);
 const show=v=>buttons.forEach((b,i)=>{b.replaceChildren(icon(starName(i,v),{size}));b.setAttribute('aria-pressed',String(v===i+1));});
 const press=optimistic(value??null,show,onRate);
 buttons.forEach((b,i)=>b.addEventListener('click',e=>{e.stopPropagation();press(v=>v===i+1?null:i+1);}));
 return countsEveryPress(box);
}
// The heart (Mealie's favourite): a toggle button named "Favorite", pressed when on; onToggle(next, before) returns
// the write's promise.
function heartButton(on,onToggle,{size=24,label='Favorite'}={}){
 const b=el('button',{type:'button',class:'pw-round pw-heart',title:label,'aria-label':label});
 const press=optimistic(!!on,v=>{b.replaceChildren(icon(v?'heart':'heart-outline',{size}));b.setAttribute('aria-pressed',String(v));},onToggle);
 b.addEventListener('click',e=>{e.stopPropagation();press(v=>!v);});
 return countsEveryPress(b);
}
// Layout of these widgets (class names pw-icon, pw-round, pw-kebab, pw-kmenu, pw-stars, pw-star, pw-heart).
addCss(`
body[data-app=platewright] .pw-icon{display:inline-block;flex:none;vertical-align:middle}
body[data-app=platewright] .pw-round{display:inline-grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer}
body[data-app=platewright] .pw-round:hover{background:#0000000f}
body[data-app=platewright] .pw-kebab{position:relative;display:inline-block}
body[data-app=platewright] .pw-kmenu{position:absolute;right:0;top:100%;z-index:40;display:flex;flex-direction:column;min-width:200px;padding:8px 0;background:#fff;border-radius:4px;box-shadow:0 5px 5px -3px #0003,0 8px 10px 1px #00000024,0 3px 14px 2px #0000001f}
body[data-app=platewright] .pw-kmenu>button{display:flex;align-items:center;gap:16px;min-height:44px;padding:0 16px;border:0;border-radius:0;background:transparent;color:#212121;font-size:14px;text-align:left;white-space:nowrap}
body[data-app=platewright] .pw-kmenu>button:hover{background:#f5f5f5}
body[data-app=platewright] .pw-kmenu>button[disabled]{color:#9e9e9e}
body[data-app=platewright] .pw-kmenu .pw-icon{color:#616161}
body[data-app=platewright] .pw-stars{display:inline-flex;align-items:center;gap:0;color:var(--accent)}
body[data-app=platewright] .pw-star{display:inline-grid;place-items:center;width:28px;height:28px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer}
body[data-app=platewright] .pw-heart[aria-pressed=true]{color:var(--accent)}
`);
