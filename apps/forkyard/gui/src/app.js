import {call,connect,discovery} from '/src/api.js';
import {route,missingPage} from '/src/router.js';
import {h,box,link,enc,notify} from '/src/ui.js';
import {searchForm} from '/src/account.js';
import {icon,avatar} from '/src/icons.js';

const main = document.querySelector('main');
let generation = 0;
let renderedRoute;
function header(ctx) {
  const menu = ctx.viewer && ctx.tools.has('people.get') && h('details',{class:'account-menu'},h('summary',{'aria-label':'Account menu'},avatar(ctx.viewer.account_id),icon('down')),
    box('dropdown',h('strong',{},ctx.viewer.handle),link('/'+enc(ctx.viewer.handle),'Your profile'),link('/'+enc(ctx.viewer.handle)+'?tab=repositories','Your repositories'),ctx.tools.has('stars.list') && link('/'+enc(ctx.viewer.handle)+'?tab=stars','Your stars'),ctx.tools.has('notifications.list') && link('/notifications','Notifications')));
  document.querySelector('#header').replaceChildren(h('div',{class:'global'},link('/',[h('img',{src:'/favicon.svg',alt:'',width:34,height:34}),h('strong',{},'Forkyard')],'brand'),
    h('span',{class:'header-rule'}),link('/','Dashboard','global-home'),box('push-right',ctx.tools.has('repos.search') && searchForm(go,'',true)),
    ctx.tools.has('notifications.list') && h('a',{href:'/notifications',class:'bell','aria-label':ctx.unread+' unread notifications'},icon('bell'),ctx.unread>0 && h('span',{},ctx.unread)),menu));
}
async function render(message) {
  const ticket = ++generation;
  renderedRoute = location.pathname+location.search;
  main.setAttribute('aria-busy','true');
  notify('');
  try {
    const tools = await discovery();
    const [people,repos,notes] = await Promise.all([
      tools.has('people.search') ? call('people.search',{query:''}) : {accounts:[]},
      tools.has('repos.search') ? call('repos.search') : {repositories:[]},
      tools.has('notifications.list') ? call('notifications.list') : {notifications:[]}
    ]);
    const target = location.pathname.split('/').filter(Boolean);
    let observed;
    if (target.length<2 || ['search','notifications'].includes(target[0])) {
      observed = repos.repositories[0] ? await call('repos.get',{repo:repos.repositories[0].repo}) :
        people.accounts[0] && await call('people.get',{handle:people.accounts[0].handle});
    }
    const ctx = {tools,people:people.accounts,repos:repos.repositories,notifications:notes.notifications,unread:notes.notifications.filter(n=>n.unread).length,
      viewer:observed?.viewer,version:observed?.version || repos.version,go,missing:()=>Object.assign(Error('Page not found'),{code:'not_found'})};
    let content;
    try { content = await route(ctx); }
    catch (error) {
      if (!['not_found','commit_not_found','branch_not_found','invalid_arguments'].includes(error.code) && !(error instanceof URIError)) throw error;
      ctx.pageTitle = 'Page not found';
      content = missingPage();
    }
    if (ticket!==generation) return;
    header(ctx);
    main.replaceChildren(content);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    document.title = (ctx.pageTitle || main.querySelector('h1')?.textContent || 'Dashboard')+' · Forkyard';
    if (message) notify(message);
  } catch (e) {
    if (ticket!==generation) return;
    document.title = 'Unable to load this page · Forkyard';
    main.replaceChildren(h('h1',{},'Unable to load this page'),h('button',{onclick:()=>render()},'Try again'));
    notify(e.message,true);
  } finally { if (ticket===generation) main.setAttribute('aria-busy','false'); }
}
async function go(url,message) {
  const changed = url !== location.pathname+location.search;
  if (changed) history.pushState(null,'',url);
  await render(message);
  if (changed) window.scrollTo(0,0);
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href]');
  if (!a || a.hasAttribute('download') || a.origin!==location.origin || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || a.hash || a.target) return;
  event.preventDefault();
  go(a.pathname+a.search);
});
document.addEventListener('keydown',e=>{
  if (e.key==='/' && !e.ctrlKey && !e.metaKey && !e.target.matches('input,textarea,select')) {
    e.preventDefault();
    document.querySelector('.compact input')?.focus();
  }
});
window.addEventListener('popstate',()=>{
  if (location.pathname+location.search!==renderedRoute) render();
});
connect().then(()=>render()).catch(e=>{
  document.title = 'Open your access link · Forkyard';
  main.replaceChildren(h('h1',{},'Open your Forkyard access link'),h('p',{},e.message));
  main.setAttribute('aria-busy','false');
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/navigation.js').catch(()=>{});
