// Classquatch: App-owned pages on the public Web Host over the fixed Agent MCP connection. A course-site shell (global
// navigation rail, breadcrumb bar, course navigation) with one route per page; each page lives in src/pages/. Every
// control calls the same classquatch.* tools an agent would, under the same policy; nothing here touches Infra operations.
import {el,link,onNavigate,icon,connect} from '/src/shell.js';
import {S,store,enc,app,busy,status,statusError,load,setRenderer,pathFor,itemPath} from '/src/state.js';
import {zoneLabel} from '/src/format.js';
import {initials,courseOf,termName,courseColor,sortedCourses} from '/src/components.js';
import {dashboardPage} from '/src/pages/dashboard.js';
import {coursesPage} from '/src/pages/courses.js';
import {courseGradesPage,allGradesPage} from '/src/pages/grades.js';
import {courseHomePage,syllabusPage} from '/src/pages/course.js';
import {indexPage} from '/src/pages/index.js';
import {assignmentPage} from '/src/pages/assignment.js';
import {quizPage} from '/src/pages/quiz.js';
import {discussionsPage} from '/src/pages/discussions.js';
import {announcementsPage} from '/src/pages/announcements.js';
import {calendarPage} from '/src/pages/calendar.js';

const PAGES=['dashboard','course','assignments','quiz','discussions','announcements','calendar','grades'];
let renderTicket=0;

// ---- Routes: course-site paths, kept in the address bar so reload, back/forward and direct visits work ----
// Ids as the tools accept them; any other path segment is not a page.
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const SECTION={assignments:'assignments',quizzes:'quiz',discussion_topics:'discussions',announcements:'announcements',grades:'grades'};
function resolve(href){
 const u=new URL(href,location.origin),p=u.pathname.replace(/\/+$/,'')||'/',q=k=>u.searchParams.get(k);
 if(p==='/')return {page:'dashboard'};
 if(p==='/calendar')return {page:'calendar',week:q('week')};
 if(p==='/courses')return {page:'courses'};
 if(p==='/grades')return {page:'grades',cid:null};
 const a=/^\/announcements(?:\/([^/]+))?$/.exec(p);
 if(a&&a[1]&&!ID.test(decodeURIComponent(a[1])))return {page:'missing'};
 if(a)return {page:'announcements',cid:null,id:a[1]?decodeURIComponent(a[1]):null,filter:q('filter'),terms:q('terms')};
 const m=/^\/courses\/([^/]+)(?:\/(.*))?$/.exec(p);
 if(m){
  const parts=(m[2]||'').split('/').filter(Boolean).map(decodeURIComponent),cid=decodeURIComponent(m[1]),[sec,id]=parts;
  if(!ID.test(cid)||parts.length>2||(id&&!ID.test(id)))return {page:'missing'};
  if(!sec)return {page:'course',cid};
  if(sec==='assignments'&&id==='syllabus')return {page:'syllabus',cid};
  if(SECTION[sec]&&!(sec==='grades'&&id))return {page:SECTION[sec],cid,id:id||null,arrange:q('arrange'),filter:q('filter')};
 }
 return {page:'missing'};
}
// Earlier fragment links (#page=grades&course=…) still open the same page.
function legacyLink(){
 const h=new URLSearchParams(location.hash.slice(1)),page=h.get('page');
 if(!PAGES.includes(page))return;
 if(h.get('course'))store.set('course',h.get('course'));
 const it=S.records.find(i=>i.id===h.get('item')),week=/^\d{4}-\d\d-\d\d$/.test(h.get('week')||'')?h.get('week'):null;
 history.replaceState(null,'',it?itemPath(it):page==='announcements'&&h.get('item')?pathFor(page)+'/'+enc(h.get('item')):page==='calendar'&&week?'/calendar?week='+week:pathFor(page));
}

// ---- Global navigation rail and its trays ----
const avatarMark=el('span',{class:'cq-avatar','aria-hidden':'true'},'');
const railLink=(href,id,label,ic)=>link(href,{class:'cq-rail-item','data-rail':id},icon(ic,26),el('span',{},label));
const railButton=(id,label,ic,onclick)=>el('button',{type:'button',class:'cq-rail-item','data-rail':id,'aria-expanded':'false','aria-controls':'cq-tray',onclick},ic,el('span',{},label));
const rail=el('nav',{class:'cq-rail','aria-label':'Global'},
 link('/',{class:'cq-rail-mark','aria-label':'Classquatch dashboard'},icon('mark',40,'cq-mark')),
 railButton('account','Account',avatarMark,()=>openTray('account')),
 railLink('/','dashboard','Dashboard','dashboard'),
 railButton('courses','Courses',icon('courses',26),()=>openTray('courses')),
 railLink('/calendar','calendar','Calendar','calendar'));
const tray=el('aside',{id:'cq-tray',class:'cq-tray',hidden:true,'aria-label':'Tray'});
const shade=el('div',{class:'cq-shade',hidden:true,'aria-hidden':'true'});
let trayKind=null;
function openTray(kind){
 if(trayKind===kind){closeTray(true);return;}
 trayKind=kind;tray.hidden=false;shade.hidden=false;tray.dataset.tray=kind;tray.setAttribute('aria-label',kind==='account'?'Account':'Courses');
 for(const b of rail.querySelectorAll('button[data-rail]'))b.setAttribute('aria-expanded',String(b.dataset.rail===kind));
 const close=el('button',{type:'button',class:'cq-tray-close cq-icon-button','aria-label':'Close',onclick:()=>closeTray(true)},icon('close',20));
 tray.replaceChildren(close,...(kind==='account'?accountTray():coursesTray()).filter(Boolean));
 close.focus();
}
function closeTray(refocus=false){
 const was=trayKind;trayKind=null;tray.hidden=true;shade.hidden=true;
 for(const b of rail.querySelectorAll('button[data-rail]'))b.setAttribute('aria-expanded','false');
 if(refocus&&was)rail.querySelector('button[data-rail='+was+']')?.focus();
}
function accountTray(){
 const a=S.aux.account;if(!a)return [el('h2',{},'Account'),el('p',{class:'soon'},'The account is not available.')];
 const item=(href,ic,label)=>el('li',{},link(href,{onclick:()=>closeTray()},icon(ic,20),label));
 return [el('div',{class:'cq-tray-head'},el('span',{class:'cq-avatar large','aria-hidden':'true'},initials(a.student.name)),
   el('h2',{},a.student.preferred_name||a.student.name),el('p',{class:'cq-tray-sub'},a.student.program||a.site.university)),
  el('ul',{class:'cq-tray-links'},item('/grades','grades','Grades'),item('/courses','courses','All courses'),item('/announcements','announcement','Announcements'),item('/calendar','calendar','Calendar'))];
}
function coursesTray(){
 const cur=sortedCourses().filter(c=>c.course_status!=='concluded'),past=(S.aux.courses||[]).length-cur.length;
 const row=c=>el('li',{class:'cq-tray-course'},el('span',{class:'cq-tray-bar '+courseColor(c.course_id),'aria-hidden':'true'}),
  el('div',{},link('/courses/'+enc(c.course_id),{onclick:()=>closeTray()},c.code+': '+c.title),el('small',{},termName(c.course_id))));
 return [el('h2',{},'Courses'),
  link('/courses',{class:'cq-tray-all',onclick:()=>closeTray()},'All courses'+(past?' · '+past+' from past terms':'')),
  cur.length?el('ul',{class:'cq-tray-list','data-list':'current-courses'},cur.map(row)):el('p',{class:'soon'},'You have no current courses.')];
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&trayKind)closeTray(true);});
document.addEventListener('click',e=>{if(trayKind&&!tray.contains(e.target)&&!rail.contains(e.target))closeTray();});

// ---- Breadcrumb bar ----
const crumbs=el('ol',{class:'cq-crumbs'});
const navToggle=el('button',{type:'button',class:'cq-icon-button','aria-label':'Show or hide course navigation','aria-expanded':'true',onclick:()=>{
 const off=document.body.classList.toggle('cq-nav-off');navToggle.setAttribute('aria-expanded',String(!off));try{localStorage.setItem('classquatch-nav-off',off?'1':'');}catch{}}},icon('hamburger',26));
// The site's time zone, said once at the foot of each page ("Times are in Mountain Time").
const zone=el('p',{class:'cq-zone','data-zone':S.TZ},icon('clock',14),el('span',{},''));
const header=el('header',{class:'cq-top'},el('div',{class:'cq-top-inner'},navToggle,el('nav',{class:'cq-crumb-nav','aria-label':'Breadcrumbs'},crumbs),status));
const body=el('div',{class:'cq-body'});
const skip=el('a',{href:'#content',class:'cq-skip',onclick:e=>{e.preventDefault();document.getElementById('content')?.focus();}},'Skip to content');
app.replaceChildren(skip,rail,header,body,shade,tray);
// Below 600 px the course navigation starts folded away; the hamburger opens it.
const narrow=matchMedia('(max-width:600px)').matches;
try{if(narrow||localStorage.getItem('classquatch-nav-off'))document.body.classList.add('cq-nav-off');}catch{}
navToggle.setAttribute('aria-expanded',String(!document.body.classList.contains('cq-nav-off')));

// ---- Course navigation, content and sidebar ----
const COURSE_NAV=[['course','Home',''],['syllabus','Syllabus','/assignments/syllabus'],['assignments','Assignments','/assignments'],['quiz','Quizzes','/quizzes'],
 ['discussions','Discussions','/discussion_topics'],['announcements','Announcements','/announcements'],['grades','Grades','/grades']];
function chrome(view){
 const r=S.route,active=r.cid||r.page==='courses'?'courses':r.page==='calendar'?'calendar':r.page==='dashboard'?'dashboard':'';
 for(const a of rail.querySelectorAll('[data-rail]')){a.removeAttribute('aria-current');if(a.dataset.rail===active&&a.tagName==='A')a.setAttribute('aria-current','page');a.classList.toggle('active',a.dataset.rail===active);}
 const course=r.cid&&courseOf(r.cid),trail=view.crumbs||[];
 crumbs.replaceChildren(...trail.map(([label,href],i)=>el('li',{},i<trail.length-1&&href?link(href,{},label):el('span',{'aria-current':i===trail.length-1?'page':null},label))));
 navToggle.hidden=!r.cid;
 zone.dataset.zone=S.TZ;zone.lastChild.textContent='Times are in '+zoneLabel();
 const main=el('main',{class:'detail'+(view.mainClass?' '+view.mainClass:''),id:'content',tabindex:'-1','data-page':r.page,...(view.selected?{'data-selected-id':view.selected}:{})},
  el('div',{class:'cq-page','data-page':r.page,'data-state':'ready'},view.main),zone);
 const nav=r.cid?el('nav',{class:'cq-course-nav','aria-label':(course?course.code:'Course')+' course navigation'},el('ul',{},COURSE_NAV.map(([id,label,suffix])=>el('li',{},
  link('/courses/'+enc(r.cid)+suffix,{'data-section':id,...(r.page===id?{'aria-current':'page'}:{})},label))))):null;
 body.className='cq-body'+(nav?' with-nav':'')+(view.aside?' with-aside':'')+(view.asideFirst?' aside-first':'');
 body.replaceChildren(...[nav,main,view.aside?el('div',{class:'cq-aside-wrap'},el('aside',{class:'cq-aside','aria-label':view.asideLabel||'Sidebar'},view.aside)):null].filter(Boolean));
 document.title=[...trail.map(x=>x[0])].reverse().concat('Classquatch').join(' · ');
}

const missingPage=()=>({crumbs:[['Page not found']],main:el('div',{class:'cq-missing','data-missing':'true'},icon('mark',56,'cq-missing-mark'),el('h1',{},'Page not found'),
 el('p',{},'This page does not exist. The course, item or announcement may not be in this account, or the address was mistyped.'),
 el('ul',{class:'cq-missing-links'},el('li',{},link('/',{class:'cq-button'},icon('dashboard',18),'Dashboard')),el('li',{},link('/courses',{class:'cq-button'},icon('courses',18),'All courses')),el('li',{},link('/calendar',{class:'cq-button'},icon('calendar',18),'Calendar'))))});
const PAGE_VIEWS={dashboard:dashboardPage,courses:coursesPage,course:courseHomePage,syllabus:syllabusPage,
 grades:p=>p.cid?courseGradesPage(p):allGradesPage(p),
 assignments:p=>p.id?assignmentPage(p):indexPage(p,'assignment'),quiz:p=>p.id?quizPage(p):indexPage(p,'quiz'),
 discussions:discussionsPage,announcements:announcementsPage,calendar:calendarPage};

// The control that had focus before a re-render (a write, Refresh, a filter) gets it back afterwards.
function focusKey(){
 const a=document.activeElement;if(!a||!body.contains(a))return null;
 const attr=['data-action','data-filter','data-ics','data-course-toggle','data-field'].find(k=>a.hasAttribute(k));if(!attr)return null;
 const own='['+attr+'="'+CSS.escape(a.getAttribute(attr))+'"]',scope=a.parentElement?.closest('[data-post],[data-group],[data-entry]');
 const k=scope&&['data-post','data-group','data-entry'].find(x=>scope.hasAttribute(x));
 return k?'['+k+'="'+CSS.escape(scope.getAttribute(k))+'"] '+own:own;
}
const routeKey=r=>[r.page,r.cid||'',r.id||''].join('|');
async function render(kind='replace'){
 const ticket=++renderTicket,refocus=focusKey(),before=S.route&&routeKey(S.route);busy(true);closeTray();
 try{
  await load();if(ticket!==renderTicket)return;
  if(S.aux.account)avatarMark.textContent=initials(S.aux.account.student.name);
  if(location.hash)legacyLink();
  S.route=resolve(location.pathname+location.search);
  // An item opened under another course's path moves to its own address.
  const it=S.route.id&&S.records.find(i=>i.id===S.route.id);
  if(it&&S.route.cid&&it.course_id!==S.route.cid){history.replaceState(null,'',itemPath(it));S.route=resolve(location.pathname+location.search);}
  if(S.route.cid)store.set('course',S.route.cid);
  let view;
  try{view=await (PAGE_VIEWS[S.route.page]||missingPage)(S.route);}
  catch(e){if(e.code!=='not_found')throw e;S.route={page:'missing'};view=missingPage();}
  if(ticket!==renderTicket)return;
  chrome(view);
  status.textContent=S.saved?'Saved':'';S.saved=false;delete status.dataset.error;delete status.dataset.code;
  // A new page starts at its top with focus on the content; the same page (a week, a filter, a write) keeps its place.
  const after=S.focusAfter&&body.querySelector(S.focusAfter);S.focusAfter=null;
  if(kind==='push'&&routeKey(S.route)!==before){window.scrollTo(0,0);document.getElementById('content')?.focus({preventScroll:true});}
  else if(after){if(!after.matches('a[href],button,input,select,textarea,[tabindex]'))after.tabIndex=-1;after.focus();}
  else if(refocus)body.querySelector(refocus)?.focus({preventScroll:true});
 }catch(e){statusError(e);}
 finally{if(ticket===renderTicket)busy(false);}
}
setRenderer(()=>render('replace'));

onNavigate((href,kind)=>render(kind));
try{await connect();}catch(e){statusError(e);}
await render();
