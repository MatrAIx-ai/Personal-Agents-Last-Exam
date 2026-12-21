// Dashboard: a card for each current course, missing and late work, recent notices; the to-do in the sidebar.
import {el,link,icon,has,call as hostCall,go} from '/src/shell.js';
import {S,T,enc,render,itemPath,statusError} from '/src/state.js';
import {short,plural,pts,NOTICE,todoLabel,todoCheckpoint} from '/src/format.js';
import {inTerm,termName,courseColor,itemRow,chip,pick,openNotice,NOTICE_ICON,ROW_ICON} from '/src/components.js';

let noticeKind='';

// The band of a course card: the course's own colour, as a course without a picture shows it.
const band=c=>link('/courses/'+enc(c.course_id),{class:'cq-card-band '+courseColor(c.course_id),'aria-label':c.code+' home',tabindex:'-1'});
function card(c,n){
 const base='/courses/'+enc(c.course_id),unread=c.unread_announcements||0;
 const tool=(href,ic,label,badge)=>link(href,{class:'cq-card-link','aria-label':label+(badge?', '+badge+' unread':'')},icon(ic,22),badge?el('span',{class:'cq-badge','aria-hidden':'true'},String(badge)):null);
 return el('li',{class:'cq-card','data-card':c.course_id},
  band(c),
  el('div',{class:'cq-card-body'},
   link(base,{class:'cq-card-title '+courseColor(c.course_id)},c.title),
   el('span',{class:'cq-card-code'},c.code),
   el('span',{class:'cq-card-term'},termName(c.course_id))),
  el('div',{class:'cq-card-links'},
   tool(base+'/announcements','announcement',c.code+' announcements',unread),
   tool(base+'/assignments','assignment',c.code+' assignments'),
   tool(base+'/discussion_topics','discussion',c.code+' discussions'),
   tool(base+'/grades','grades',c.code+' grades')));
}

function todoBox(){
 const t=S.aux.todo;
 const byId=new Map(S.records.map(i=>[i.id,i]));
 const items=t?t.items.filter(x=>inTerm(x.course_id)).sort((a,b)=>(Date.parse(a.due_at)||Infinity)-(Date.parse(b.due_at)||Infinity)):[];
 const row=x=>{
  const it=byId.get(x.item_id),href=it&&x.kind!=='course_event'?itemPath(it):'/calendar';
  return el('li',{class:'todo-row','data-record-id':x.item_id,'data-checkpoint':x.checkpoint,onclick:e=>{if(!e.target.closest('a'))go(href);}},
   icon(ROW_ICON[x.kind]||'todo',20),
   el('div',{},link(href,{},todoLabel(x)),
    todoCheckpoint(x)?el('small',{class:'cq-todo-checkpoint'},todoCheckpoint(x)):null,
    el('small',{},x.course_code),
    el('small',{},[x.points!=null?plural(x.points,'point'):null,x.due_at?short(x.due_at,'by'):'No due date'].filter(Boolean).join(' · ')),
    x.reason==='overdue_open'||x.late||it?.item_status==='missing'?el('span',{class:'cq-todo-chips'},x.reason==='overdue_open'?chip('Overdue','warn'):null,it?.item_status==='missing'?chip('Missing','warn'):null,x.late?chip('Late','warn'):null):null));
 };
 return el('section',{class:'cq-aside-box','data-aside':'todo'},
  el('div',{class:'cq-aside-head'},el('h2',{},'Your to-do'),el('span',{class:'cq-count','data-figure':'todo-count'},el('strong',{},t?String(items.length):'—'),' due soon')),
  !t?el('p',{class:'soon'},'The to-do list is not available.'):
  items.length?el('ul',{class:'cq-todo'},items.map(row)):el('p',{class:'soon'},'Nothing due in the next 7 days.'),
  el('p',{class:'cq-aside-note'},'The next 7 days and overdue work still accepted, by your due date.'));
}

export async function dashboardPage(){
 const a=S.aux,acct=a.account;
 if(!acct)return {crumbs:[['Dashboard']],main:el('div',{class:'cq-doc'},el('h1',{},'Dashboard'),el('p',{class:'notice',role:'alert'},a.errors.join(' ')||'The course site is not reachable.'))};
 const current=(a.courses||[]).filter(c=>c.course_status!=='concluded');
 const missing=S.records.filter(i=>(i.item_status==='missing'||i.late)&&inTerm(i.course_id)).sort((x,y)=>(Date.parse(x.dates.due_at)||0)-(Date.parse(y.dates.due_at)||0));
 const unread=has(T+'announcements.list')?(await hostCall(T+'announcements.list',{read_state:'unread'})).announcements.filter(n=>inTerm(n.course_id)).length:acct.unread_announcements;
 const all=noticeKind&&has(T+'notices.list')?(await hostCall(T+'notices.list',{kind:noticeKind})).notices:a.notices||[];
 const notices=[...all].sort((x,y)=>Date.parse(y.created_at)-Date.parse(x.created_at)).slice(0,6);
 const missingMeta=i=>[['Due',short(i.dates.due_at,'by')+(i.override_source?' (your date)':'')],...(i.points!=null?[['',pts(i.points)]]:[])];
 const main=el('div',{class:'cq-dashboard','data-view':'overview'},
  el('div',{class:'cq-page-head'},el('h1',{},'Dashboard')),
  el('section',{class:'cq-dash-section','aria-labelledby':'cards-title'},
   el('h2',{id:'cards-title',class:'cq-section-title'},'Current courses ',el('span',{class:'cq-muted'},'('+current.length+')')),
   current.length?el('ul',{class:'cq-cards','data-list':'courses'},current.map(card)):el('p',{class:'soon'},'You have no current courses.'),
   el('p',{class:'cq-more-link'},link('/courses',{},'All courses, including past terms'))),
  el('section',{class:'cq-dash-section'},
   el('div',{class:'cq-section-head'},el('h2',{class:'cq-section-title'},'Missing and late work'),el('span',{class:'cq-count','data-figure':'missing-count'},el('strong',{},String(missing.length)),missing.length===1?' item':' items')),
   missing.length?el('ul',{class:'cq-rows cq-boxed','data-list':'missing'},missing.map(i=>itemRow(i,{course:true,attrs:{'data-item':i.id},meta:missingMeta(i)}))):el('p',{class:'soon'},'Nothing missing or late.')),
  el('section',{class:'cq-dash-section'},
   el('div',{class:'cq-section-head'},el('h2',{class:'cq-section-title'},'Recent notices'),
    pick({'data-filter':'notice-kind','aria-label':'Notice kind'},[['','All notices'],...Object.entries(NOTICE)],noticeKind,v=>{noticeKind=v;render();})),
   notices.length?el('ul',{class:'cq-notices wide','data-list':'notices'},notices.map(n=>el('li',{class:'cq-notice','data-notice':n.notice_id,'data-kind':n.kind},
    el('span',{class:'cq-notice-icon'},icon(NOTICE_ICON[n.kind]||'announcement',20)),
    el('div',{class:'cq-notice-main'},el('button',{type:'button',class:'cq-notice-title','data-action':'open-notice',onclick:()=>openNotice(n).catch(statusError)},n.title),el('p',{class:'snippet'},n.body)),
    el('time',{class:'cq-notice-end'},short(n.created_at))))):el('p',{class:'soon'},noticeKind?'No notices of this kind.':'No notices yet.')));
 const aside=el('div',{},todoBox(),
  el('section',{class:'cq-aside-box','data-aside':'announcements'},
   el('h2',{},'Announcements'),
   link('/announcements?filter=unread',{class:'cq-unread-link','data-action':'unread'},icon('announcement',20),el('span',{},el('strong',{},String(unread)),' unread '+(unread===1?'announcement':'announcements')))),
  link('/grades',{class:'cq-button cq-wide-button','data-action':'view-grades'},icon('grades',18),'Grades for all courses'));
 return {crumbs:[['Dashboard']],main,mainClass:'wide-pad',aside,asideLabel:'Your to-do and announcements'};
}
