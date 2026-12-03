// Course home (latest announcements, course facts, requests and notices; to-do and this week) and the Syllabus.
import {el,link,icon,has,call as hostCall} from '/src/shell.js';
import {S,T,enc,render,itemPath,statusError} from '/src/state.js';
import {short,dayOnly,longDay,clockOf,parts,zoned,addDays,ymd,plural,REASON,EXT,NOTICE,todoLabel,todoCheckpoint} from '/src/format.js';
import {initials,pick,openNotice,miniCalendar,courseCrumb,ROW_ICON} from '/src/components.js';

let extFilter='all',courseNoticeKind='',allCourseNotices=false;
const COURSE_NOTICES=8;
const REASON_LIST=x=>{const r=x.allowed_reasons.map(r=>REASON[r].toLowerCase()+(x.documentation_required.includes(r)?' (with a document)':''));return r.length<2?r.join(''):r.slice(0,-1).join(', ')+' or '+r[r.length-1];};
const itemTitle=id=>S.records.find(i=>i.id===id)?.title||id;
// On the course's own page a notice title leaves out its course code ("ENVS 310: Lab 6 posted" reads "Lab 6 posted").
const untag=(title,code)=>title.startsWith(code+': ')?title.slice(code.length+2):title;

export async function courseHomePage(p){
 const r=await hostCall(T+'courses.get',{id:p.cid}),c=r.course,g=c.grading,x=c.syllabus.extension_rules;
 const now=S.aux.as_of,week=new Date(Date.parse(now)+7*86400000).toISOString();
 const [ann,exts,notes,cal]=await Promise.all([
  has(T+'announcements.list')?hostCall(T+'announcements.list',{course_id:c.course_id,read_state:'all'}).then(v=>v.announcements):[],
  has(T+'extensions.list')?hostCall(T+'extensions.list',{course_id:c.course_id,extension_status:extFilter}).then(v=>v.extensions):null,
  has(T+'notices.list')?hostCall(T+'notices.list',{course_id:c.course_id,...(courseNoticeKind?{kind:courseNoticeKind}:{})}).then(v=>v.notices):null,
  has(T+'calendar.list')?hostCall(T+'calendar.list',{from:now,to:week,course_id:c.course_id}).then(v=>v.entries):[]]);
 const term=(S.aux.account?.terms||[]).find(t=>t.term_id===c.term_id);
 const recent=[...ann].sort((a,b)=>Date.parse(b.posted_at)-Date.parse(a.posted_at)).slice(0,3);
 const main=el('div',{class:'cq-doc wide','data-course-home':c.course_id},
  el('h1',{},c.code+': '+c.title),
  el('p',{class:'cq-sub'},(term?term.name:c.term_id)+' · '+c.instructors.map(p=>p.display_name+(p.role==='teaching_assistant'?' (TA)':'')).join(', ')+(c.official_final_grade?' · Official grade '+c.official_final_grade:'')),
  c.course_status==='concluded'?el('p',{class:'notice','data-read-only':'true'},'This course concluded on '+longDay(ymd(c.concluded_at))+'. Its pages are kept for reference and are read-only.'):null,
  el('section',{class:'cq-recent'},el('h2',{},'Latest announcements'),
   recent.length?el('ul',{class:'cq-announce-list'},recent.map(n=>el('li',{class:'cq-announce','data-announcement':n.announcement_id,'data-read-state':n.read_state},
    el('span',{class:'cq-avatar','aria-hidden':'true'},initials(n.author_name)),
    el('div',{},link('/courses/'+enc(c.course_id)+'/announcements/'+enc(n.announcement_id),{class:'cq-row-title'},n.title),el('p',{class:'cq-preview'},n.preview||'')),
    el('div',{class:'cq-announce-end'},n.read_state==='unread'?el('span',{class:'cq-dot','aria-label':'Unread'}):null,el('time',{},short(n.posted_at)))))):el('p',{class:'soon'},'No announcements yet.')),
  el('section',{},el('h2',{},'Course information'),
   el('p',{},(g.basis==='weighted'?'Your grade is weighted by assignment group: ':'Your grade is the total of points earned: ')+c.assignment_groups.map(a=>a.name+(a.weight!=null?' '+a.weight+'%':'')+(a.drop_lowest?' (lowest '+(a.drop_lowest===1?'score':a.drop_lowest+' scores')+' dropped)':'')).join(', ')+'.'),
   el('p',{},'Late work loses '+g.late_policy.percent_per_day+'% of the points per day late, at most '+g.late_policy.cap_percent+'%. Missing work counts as '+g.missing_percent+'%.'),
   el('p',{},x.accepts_requests?'You can ask for an extension ('+REASON_LIST(x)+') at least '+x.min_hours_before_due+' hours before your due date: up to '+plural(x.max_extension_days,'more day')+', '+plural(x.per_term_limit,'request')+' per term.':'This course does not accept extension requests.')),
  exts?el('div',{class:'head-row'},el('h2',{},'Your extension requests'),pick({'data-filter':'extension-status','aria-label':'Request status'},[['all','All requests'],...Object.entries(EXT)],extFilter,v=>{extFilter=v;render();})):null,
  exts?(exts.length?el('ul',{class:'plain','data-list':'extensions'},exts.map(e=>el('li',{'data-extension':e.extension_id,'data-status':e.extension_status},
   el('span',{class:'cq-chip'+(e.extension_status==='pending'?' warn':'')},EXT[e.extension_status]),' ',el('strong',{},itemTitle(e.item_id)),' · '+REASON[e.reason]+' · new due date '+short(e.requested_due_at,'by')+' · asked '+short(e.requested_at),
   e.decided_due_at?el('small',{},'Approved due date '+short(e.decided_due_at,'by')):null,e.decision_note?el('small',{},e.decision_note):null))):el('p',{class:'soon'},'No requests with this status.')):null,
  notes?el('div',{class:'head-row'},el('h2',{},'Notices for '+c.code),pick({'data-filter':'course-notice-kind','aria-label':'Notice kind'},[['','All notices'],...Object.entries(NOTICE)],courseNoticeKind,v=>{courseNoticeKind=v;render();})):null,
  notes?(notes.length?el('ul',{class:'cq-notices','data-list':'course-notices'},(allCourseNotices?notes:notes.slice(0,COURSE_NOTICES)).map(n=>el('li',{class:'cq-notice','data-notice':n.notice_id,'data-kind':n.kind},
   el('div',{class:'cq-notice-main'},el('button',{type:'button',class:'cq-notice-title','data-action':'open-notice',onclick:()=>openNotice(n).catch(statusError)},untag(n.title,c.code)),el('p',{class:'snippet'},n.body)),
   el('time',{class:'cq-notice-end'},short(n.created_at))))):el('p',{class:'soon'},'No notices of this kind.')):null,
  notes&&notes.length>COURSE_NOTICES?el('p',{class:'soon'},(allCourseNotices?'All '+notes.length+' notices · ':'The newest '+COURSE_NOTICES+' of '+notes.length+' notices · '),el('button',{type:'button',class:'link','data-action':'all-course-notices',onclick:()=>{allCourseNotices=!allCourseNotices;render();}},allCourseNotices?'Show the newest '+COURSE_NOTICES:'Show all '+notes.length)):null);
 return {crumbs:[[c.code]],main,aside:courseAside(c,cal),asideLabel:'To-do and this week'};
}
function courseAside(c,entries){
 const todo=(S.aux.todo?.items||[]).filter(t=>t.course_id===c.course_id).sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at));
 const byId=new Map(S.records.map(i=>[i.id,i]));
 // A quiz window that is already open is listed by when it closes.
 const now=Date.parse(S.aux.as_of),opened=e=>e.entry_type==='quiz_window'&&e.end&&Date.parse(e.start)<now,at=e=>Date.parse(opened(e)?e.end:e.start);
 const soon=[...entries].filter(e=>e.entry_type==='course_event'||e.entry_type==='quiz_window').sort((a,b)=>at(a)-at(b)).slice(0,5);
 return el('div',{},
  el('section',{class:'cq-aside-box','data-aside':'todo'},el('h2',{},'Your to-do'),
   todo.length?el('ul',{class:'cq-todo'},todo.map(t=>el('li',{class:'todo-row','data-record-id':t.item_id,'data-checkpoint':t.checkpoint},icon(ROW_ICON[t.kind]||'todo',20),
    el('div',{},link(byId.get(t.item_id)?itemPath(byId.get(t.item_id)):'/calendar',{},todoLabel(t)),todoCheckpoint(t)?el('small',{},todoCheckpoint(t)):null,
     el('small',{},(t.points!=null?plural(t.points,'point')+' · ':'')+short(t.due_at,'by'),t.reason==='overdue_open'?' · overdue':''))))):el('p',{class:'soon'},'Nothing due in the next 7 days.')),
  el('section',{class:'cq-aside-box','data-aside':'coming-up'},el('div',{class:'cq-aside-head'},el('h2',{},'This week'),link('/calendar',{class:'cq-small-link'},icon('calendar',16),'Open calendar')),
   soon.length?el('ul',{class:'cq-todo'},soon.map(e=>el('li',{'data-entry':e.item_id+':'+e.entry_type},icon(e.entry_type==='quiz_window'?'quiz':'event',20),
    el('div',{},e.entry_type==='course_event'?el('span',{},e.title):link(byId.get(e.item_id)?itemPath(byId.get(e.item_id)):'/calendar',{},e.title),el('small',{},(opened(e)?'Open until '+short(e.end):short(e.start))+(e.location?' · '+e.location:'')))))):el('p',{class:'soon'},'No class events or quiz windows in the next 7 days.')));
}

// ---- Syllabus: the course's syllabus sections, its dated items, a month and the group weights ----
export async function syllabusPage(p){
 const c=(await hostCall(T+'courses.get',{id:p.cid})).course,term=(S.aux.account?.terms||[]).find(t=>t.term_id===c.term_id);
 const events=term&&has(T+'calendar.list')?(await hostCall(T+'calendar.list',{from:zoned(term.starts_on+'T00:00'),to:zoned(addDays(term.finals_end_on,1)+'T00:00'),course_id:c.course_id})).entries.filter(e=>e.entry_type==='course_event'):[];
 const startOf=new Map(events.map(e=>[e.item_id,e]));
 const at=i=>i.kind==='course_event'?startOf.get(i.id)?.start:i.dates.due_at;
 const items=S.records.filter(i=>i.course_id===c.course_id).sort((a,b)=>(Date.parse(at(a))||Infinity)-(Date.parse(at(b))||Infinity)||a.title.localeCompare(b.title));
 const today=ymd(S.aux.as_of);
 const when2=i=>{const e=startOf.get(i.id);if(i.kind==='course_event')return e?clockOf(parts(e.start))+' to '+clockOf(parts(e.end)):'';return i.dates.due_at?'due by '+clockOf(parts(i.dates.due_at)):'';};
 // Each date is written once, on the first row of its day.
 let lastDay=null;
 const row=i=>{const day=at(i)?ymd(at(i)):'',first=day!==lastDay;lastDay=day;return el('tr',{'data-summary':i.id,'data-at':day,class:first?'cq-day-first':'cq-day-more'},el('th',{scope:'row',class:'cq-nowrap'},first&&at(i)?dayOnly(at(i)):''),
  el('td',{},icon(i.kind==='course_event'?'event':ROW_ICON[i.kind]||'assignment',18),' ',i.kind==='course_event'?el('span',{},i.title):link(itemPath(i),{},i.title)),el('td',{},when2(i)));};
 const jump=el('button',{type:'button',class:'link','data-action':'scroll-to-today',onclick:()=>{const rows=[...document.querySelectorAll('[data-summary]')];const t=rows.find(r=>r.dataset.at&&r.dataset.at>=today)||rows[rows.length-1];t?.scrollIntoView({block:'center'});t?.classList.add('flash');}},'Scroll to today');
 const main=el('div',{class:'cq-doc wide','data-syllabus':c.course_id},
  el('div',{class:'cq-title-row'},el('h1',{},'Syllabus'),jump),
  c.syllabus.sections.length?c.syllabus.sections.map(s=>el('section',{class:'cq-syllabus','data-section':s.kind,'data-section-id':s.section_id},el('h2',{},s.title),el('p',{},s.text))):el('p',{class:'soon'},'No syllabus posted.'),
  el('h2',{class:'cq-summary-title'},'Dates in this course'),
  el('table',{class:'cq-table summary'},el('thead',{},el('tr',{},el('th',{},'Date'),el('th',{},'Item'),el('th',{},'Time'))),el('tbody',{},items.map(row))));
 const g=c.grading;
 const aside=el('div',{},miniCalendar(items.filter(i=>i.kind!=='course_event')),
  el('section',{class:'cq-aside-box','data-aside':'weights'},
   g.basis==='weighted'?el('h2',{},'How groups count'):el('h2',{},'Every point counts the same'),
   g.basis==='weighted'?el('table',{class:'cq-table weights'},el('thead',{},el('tr',{},el('th',{},'Group'),el('th',{},'Weight'))),
    el('tbody',{},c.assignment_groups.map(a=>el('tr',{},el('td',{},a.name),el('td',{},a.weight+'%')))),el('tfoot',{},el('tr',{},el('td',{},'Total'),el('td',{},c.assignment_groups.reduce((s,a)=>s+(a.weight||0),0)+'%')))):null));
 return {crumbs:[courseCrumb(c.course_id),['Syllabus']],main,aside,asideLabel:'Calendar and weights'};
}
