// Announcements: a course's announcements (/courses/:id/announcements), the unread list across current courses
// (/announcements, reached from the Dashboard) and the announcement page with Mark as read / Mark as unread.
import {el,link,icon,has,call as hostCall,go} from '/src/shell.js';
import {S,T,enc,render,perform} from '/src/state.js';
import {short} from '/src/format.js';
import {inTerm,rank,termName,courseCrumb,courseDot,chip,readOnlyNote,showError,takeFlash,avatar} from '/src/components.js';

const FILTERS=[['unread','Unread'],['read','Read'],['all','All']];
let annQuery='';
const base=cid=>cid?'/courses/'+enc(cid)+'/announcements':'/announcements';
const query=(filter,terms)=>{const q=new URLSearchParams();q.set('filter',filter);if(terms)q.set('terms','all');return '?'+q;};

function row(n,cid,cross){
 const href=base(cid)+'/'+enc(n.announcement_id);
 return el('li',{class:'cq-ann-row','data-record-id':n.announcement_id,'data-announcement':n.announcement_id,'data-read-state':n.read_state,onclick:e=>{if(!e.target.closest('a,button'))go(href);}},
  el('span',{class:'cq-ann-dot'},n.read_state==='unread'?el('span',{class:'cq-dot',role:'img','aria-label':'Unread'}):null),
  avatar(n.author_name,'cq-avatar-md'),
  el('div',{class:'cq-ann-main'},link(href,{class:'cq-row-title'},n.title),
   el('p',{class:'cq-ann-by'},cross?[courseDot(n.course_id),el('b',{},n.course_code),' · ']:null,n.author_name),
   n.preview?el('p',{class:'cq-preview'},n.preview):null),
  el('div',{class:'cq-ann-end'},el('span',{class:'cq-ann-label'},'Posted'),el('time',{},short(n.posted_at))));
}

async function indexPage(p){
 const cid=p.cid,cross=!cid,filter=FILTERS.some(f=>f[0]===p.filter)?p.filter:cross?'unread':'all',terms=cross&&p.terms==='all';
 const course=cid?(await hostCall(T+'courses.get',{id:cid})).course:null;
 const r=await hostCall(T+'announcements.list',{read_state:filter,...(cid?{course_id:cid}:{})});
 const all=[...r.announcements].sort((a,b)=>Date.parse(b.posted_at)-Date.parse(a.posted_at));
 const past=cross?all.filter(n=>!inTerm(n.course_id)).length:0;
 const inScope=cross&&!terms?all.filter(n=>inTerm(n.course_id)):all,q=annQuery.toLowerCase();
 const list=q?inScope.filter(n=>(n.title+' '+(n.preview||'')+' '+n.author_name).toLowerCase().includes(q)):inScope;
 const tabs=el('div',{class:'cq-segmented',role:'group','aria-label':'Show'},FILTERS.map(([v,l])=>link(base(cid)+query(v,terms),{'data-filter':v,...(v===filter?{'aria-current':'true'}:{}),class:'cq-segment'},l)));
 const search=el('label',{class:'cq-filter-wrap'},icon('search',18),el('input',{type:'search',class:'cq-filter','data-filter':'search',placeholder:'Search announcements','aria-label':'Search announcements',value:annQuery,
  onchange:e=>{annQuery=e.target.value.trim();render();}}));
 const empty=q?'No announcements match “'+annQuery+'”.':filter==='unread'?'You have read every announcement'+(cross?' in your current courses.':' in this course.'):filter==='read'?'No read announcements.':'No announcements yet.';
 let rows;
 if(terms&&list.length){
  // Current courses first, then each past term newest first, under a term heading.
  const sorted=[...list].sort((a,b)=>rank(a)-rank(b)||Date.parse(b.posted_at)-Date.parse(a.posted_at));
  rows=[];let last=null,box=null;
  for(const n of sorted){const k=rank(n);if(k!==last){box=el('ul',{class:'cq-ann-list'});rows.push(el('h2',{class:'cq-term-head','data-term-group':k?termName(n.course_id):'current'},k?termName(n.course_id):'Current courses'),box);last=k;}box.append(row(n,cid,cross));}
 }else rows=list.length?[el('ul',{class:'cq-ann-list'},list.map(n=>row(n,cid,cross)))]:[el('p',{class:'cq-empty'},empty)];
 const pastLink=cross&&past?link(base(null)+query(filter,!terms),{class:'cq-small-link','data-action':'past-terms'},terms?'Show current courses only':'Show past terms ('+past+')'):null;
 const title=cross?'Announcements':course.code+' Announcements';
 return {crumbs:cid?[courseCrumb(cid),['Announcements']]:[['Announcements']],
  main:el('div',{class:'cq-index cq-announcements','data-view':'announcements','data-filter-state':filter},
   el('div',{class:'cq-page-head'},el('h1',{},title),el('span',{class:'cq-count'},el('strong',{},String(list.length)),list.length===1?' announcement':' announcements')),
   cid?readOnlyNote(cid):el('p',{class:'cq-note'},terms?'Every course, current courses first.':'Your current courses.'+(past?'':' No past-term announcements.')),
   el('div',{id:'records',class:'cq-ann-records'},el('div',{class:'cq-ann-tools'},search,tabs,pastLink),...rows))};
}

async function detailPage(p){
 const r=await hostCall(T+'announcements.get',{id:p.id}),n=r.announcement;S.version=r.version;
 // The course path is the announcement's own; another course's path moves there.
 if(p.cid&&p.cid!==n.course_id){history.replaceState(null,'',base(n.course_id)+'/'+enc(n.announcement_id));p={...p,cid:n.course_id};S.route.cid=n.course_id;}
 const fl=takeFlash(),alert=el('p',{role:'alert',class:'form-error'}),next=n.read_state==='unread'?'read':'unread';
 const mark=has(T+'announcements.mark')?el('button',{type:'button',class:next==='read'?'primary':'','data-action':'mark-'+next,onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
  const m=await perform(T+'announcements.mark',{id:n.announcement_id,read_state:next},{refreshAfter:false});S.flash={key:n.announcement_id,text:m.read_state==='read'?'Marked as read.':'Marked as unread.'};await render();
  document.querySelector('[data-action^=mark-]')?.focus();
 }catch(e){showError(alert,e);}}},icon(next==='read'?'todo':'announcement',18),next==='read'?'Mark as read':'Mark as unread'):null;
 const back=p.cid?base(n.course_id):'/announcements'+query(n.read_state==='unread'&&next==='read'?'unread':'all');
 const main=el('article',{class:'cq-doc cq-ann-page','data-view':'announcement','data-announcement-id':n.announcement_id,'data-read-state':n.read_state},
  fl&&fl.key===n.announcement_id?el('p',{class:'notice ok',role:'status'},fl.text):null,p.cid?readOnlyNote(n.course_id):null,
  el('div',{class:'cq-title-row'},el('h1',{},n.title),el('div',{class:'cq-title-actions'},mark)),
  el('div',{class:'cq-ann-author'},avatar(n.author_name,'cq-avatar-md'),
   el('div',{},el('p',{},el('strong',{},n.author_name)),el('p',{class:'cq-note'},link('/courses/'+enc(n.course_id),{},n.course_code),' · Posted '+short(n.posted_at))),
   el('div',{class:'cq-tags'},n.read_state==='unread'?chip('Unread','warn'):chip('Read','good'))),
  el('div',{class:'cq-prose cq-ann-body'},n.body.split(/\n{2,}/).map(x=>el('p',{},x))),
  alert,
  n.read_state==='unread'?el('p',{class:'cq-note'},'Opening an announcement does not mark it read.'):null,
  el('div',{class:'cq-pager'},link(back,{class:'cq-small-link','data-action':'back-to-list'},icon('back',16),p.cid?'All '+n.course_code+' announcements':'Back to announcements'),
   link('/courses/'+enc(n.course_id),{class:'cq-small-link','data-action':'go-course'},n.course_code+' home',icon('chevron',16))));
 return {crumbs:p.cid?[courseCrumb(n.course_id),['Announcements',base(n.course_id)],[n.title]]:[['Announcements','/announcements'],[n.title]],main,selected:n.announcement_id};
}

export async function announcementsPage(p){return p.id?detailPage(p):indexPage(p);}
