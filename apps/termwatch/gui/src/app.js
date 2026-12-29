import { $,el,btn,link,block,strong,exact,heading,note,path,route,watchUntil } from './ui.js';
import {session,read,sameVersion} from './connection.js';
import {dismiss,locked,watchDialog} from './dialogs.js';
import {places,listView,inputFor} from './lists.js';
import {diffView,undoView,stalePreview} from './diff.js';

const page=$('#page');
const feedback=$('#feedback');
let serial=0;
let booted=false;

// Restore after the async list request. The browser would otherwise restore
// against the old (often much shorter) page. Only an opaque key goes into history.
const positions=new Map();
let entry;
function scrollTarget(paging) {
  // WebKit creates each new fragment entry with automatic restoration.
  history.scrollRestoration='manual';
  if (entry && page.getAttribute('aria-busy')==='false' && !page.querySelector('.problem')) {
    // Collapsing the date filter or the history filters moves the pager, even
    // when the scroll offset is unchanged. Keep their state with this entry.
    const panels=Array.from(page.querySelectorAll('details'),d=>d.open);
    positions.set(entry,{top:window.scrollY,panels});
  }
  if (!history.state?.termwatch) history.replaceState({termwatch:crypto.randomUUID()},'');
  const target=positions.get(paging?entry:history.state.termwatch);
  entry=history.state.termwatch;
  return target||{top:0,panels:[]};
}

function announce(message,bad,top,nearTop) {
  const box=note(message,bad);
  if (top>0) {
    box.classList.add('floating');
    if (nearTop) box.classList.add('bottom');
    box.append(btn('×',()=>box.remove(),{'aria-label':'Dismiss message',class:'plain'}));
  }
  feedback.replaceChildren(box);
}

function go(name,args={},{message='',draft,replace=false,bad=false}={}) {
  if (locked()) return;
  const to=path(name,args);
  // Replace a spent preview. Back returns to the review, never the submitted form.
  if (location.hash!==to) {
    if (replace) history.replaceState(null,'',to);
    else history.pushState(null,'',to);
  }
  void render({message,draft,bad});
}

function controls(s,view,p,epoch) {
  const done=message=>render({message});
  const refresh=(problem,reason)=>{
    if (epoch!==serial) return;
    if (view==='undo' && reason!==undefined) {
      page.replaceChildren(stalePreview(p.id,problem,reason,go));
      document.title='Review required · Termwatch';
      $('#workspace').focus();
      window.scrollTo(0,0);
    } else void render({message:problem,bad:!!problem});
  };
  const watch=item=>{
    const permitted=s.permitted.watch || (item.watch && s.permitted.unwatch);
    const title=item.watch?'Edit watch':'Watch';
    const star=btn((item.watch?'★ ':'☆ ')+title,()=>{
      if (epoch!==serial) return;
      // Place a floating confirmation away from the row the user clicked.
      const nearTop=star.getBoundingClientRect().top<window.innerHeight/2;
      watchDialog(item,s,message=>render({message,nearTop}),refresh);
    },{class:'watch button','aria-label':title+' '+item.name,disabled:!permitted,
      title:!permitted?'Watch changes unavailable for this account':item.watch?watchUntil(item.watch):'Add to your private watchlist'});
    return star;
  };
  return {go,done,refresh,watch};
}

function identity(s,view) {
  $('#account').replaceChildren(strong(s.viewer),' · ',el('span',{},'Volunteer'));
  $('#clock').textContent=exact(s.now);
  const can=s.permitted;
  const actions=[can.patrol?'patrol':null,can.undo?'undo':null,can.watch||can.unwatch?'watch':null].filter(Boolean);
  $('#rights').textContent=actions.length?'You can '+actions.join(', ')+'.':'Read only';
  const tab=view==='diff' || view==='history' || view==='undo' ? 'changes' : view;
  for (const a of document.querySelectorAll('header nav a')) {
    if (a.hash==='#/'+tab) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
}

async function render({message='',draft,bad=false,nearTop=false,paging=false}={}) {
  if (locked()) return;
  const current=++serial;
  const {top,panels}=scrollTarget(paging);
  dismiss();
  const {page:view,args:p}=route();
  page.inert=true;
  page.setAttribute('aria-busy','true');
  feedback.replaceChildren();
  $('#query').value=view==='items'?p.q||'':'';
  try {
    if (!['changes','items','history','diff','watchlist','undo'].includes(view)) throw Error('Page not found.');
    const args=inputFor(view,p);
    const s=await read(view==='undo'?'preview_undo':view,args);
    if (current!==serial) return;
    const c=controls(s,view,p,current);
    let content;
    if (view==='items') content=places(s,p,c);
    else if (view==='diff') {
      const history=await read('history',{id:s.change.item,limit:1});
      if (current!==serial) return;
      if (!sameVersion(history.version,s.version)) throw Error('The item changed while opening the diff. Refresh it.');
      content=diffView(s,history,c);
    } else if (view==='undo') content=undoView(s,c);
    else content=listView(s,view,p,c);
    identity(s,view);
    page.replaceChildren(content);
    page.querySelectorAll('details').forEach((d,i)=>{if (i<panels.length) d.open=panels[i];});
    if (message) announce(message,bad,top,nearTop);
  } catch (error) {
    if (current!==serial) return;
    const explanation = error.code==='invalid_arguments'?'Check the dates, filter values or item ID.':error.message;
    const errorPage=block('problem',heading('Unable to open this view'),note(explanation,true));
    if (draft) errorPage.append(el('p',{},strong('Saved reason'),' · ',draft));
    errorPage.append(block('actions',link('Recent changes','changes'),
      view==='undo'&&p.id?link('Review original change','diff',{id:p.id}):null,
      btn('Try again',()=>render({draft}))));
    page.replaceChildren(errorPage);
  } finally {
    if (current===serial) {
      page.inert=false;
      page.setAttribute('aria-busy','false');
      document.title=(page.querySelector('h1')?.textContent||'Review')+' · Termwatch';
      if (booted) $('#workspace').focus({preventScroll:true});
      window.scrollTo(0,page.querySelector('.problem')?0:top);
      booted=true;
    }
  }
}

$('#search').addEventListener('submit',event=>{
  event.preventDefault();
  go('items',{q:$('#query').value.trim()});
});
document.querySelector('.skip').addEventListener('click',e=>{
  e.preventDefault();
  $('#workspace').focus();
});
for (const input of document.querySelectorAll('aside input')) {
  input.addEventListener('change',()=>{ document.documentElement.dataset[input.name]=input.value; });
}
window.addEventListener('hashchange',()=>{ if (!locked()) void render(); });
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.button!==0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (a.hash===location.hash) {
    e.preventDefault();
    void render();
  } else if (a.closest('.pager')) {
    // On short screens the pager can be below the fold. Only a page turn
    // inherits the current scroll position. Ordinary links still start at zero.
    e.preventDefault();
    if (locked()) return;
    history.pushState(null,'',a.hash);
    void render({paging:true});
  }
});
async function connect() {
  page.setAttribute('aria-busy','true');
  try {
    await session();
    await render();
  } catch (error) {
    page.setAttribute('aria-busy','false');
    page.replaceChildren(block('problem',heading('Unable to connect'),note(error.message,true),
      btn('Try again',connect)));
  }
}
void connect();
