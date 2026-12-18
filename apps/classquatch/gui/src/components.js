// Shared parts of the pages: course facts, grouped index rows, status chips, the facts block, the month calendar.
import {el,link,go,icon} from '/src/shell.js';
import {S,store,enc,render,itemPath} from '/src/state.js';
import {short,ymd,addDays,mondayOf,longDay,pts} from '/src/format.js';
import {messageOf,needsReload} from '/src/messages.js';

// ---- Courses and terms ----
export const rank=i=>S.rank.get(i.course_id)||0;
export const sortItems=(a,b)=>rank(a)-rank(b)||(Date.parse(a.dates.due_at)||Infinity)-(Date.parse(b.dates.due_at)||Infinity)||a.title.localeCompare(b.title);
// Initials of a name, leaving out titles such as "Prof." or "Dr.".
export const initials=n=>{const w=String(n||'?').split(/\s+/).filter(Boolean),names=w.filter(x=>!/\.$/.test(x));return (names.length?names:w).slice(0,2).map(x=>x[0]).join('').toUpperCase();};
export const avatar=(name,cls='')=>el('span',{class:('cq-avatar '+cls).trim(),'aria-hidden':'true'},initials(name));
export const courseOf=id=>(S.aux.courses||[]).find(c=>c.course_id===id)||null;
export const currentCourses=()=>{const cs=S.aux.courses;return cs?new Set(cs.filter(c=>c.course_status!=='concluded').map(c=>c.course_id)):null;};
export const inTerm=courseId=>{const s=currentCourses();return !s||s.has(courseId);};
export const concluded=courseId=>courseOf(courseId)?.course_status==='concluded';
export const termOf=courseId=>{const c=courseOf(courseId);return (S.aux.account?.terms||[]).find(t=>t.term_id===c?.term_id)||null;};
export const termName=courseId=>termOf(courseId)?.name||courseOf(courseId)?.term_id||'';
export const courseCode=id=>courseOf(id)?.code||id;
export const itemTitle=id=>S.records.find(i=>i.id===id)?.title||id;
export const courseCrumb=cid=>{const c=courseOf(cid);return [c?c.code:cid,'/courses/'+enc(cid)];};
export const readOnlyNote=courseId=>concluded(courseId)?el('p',{class:'notice','data-read-only':'true'},courseCode(courseId)+' has concluded ('+termName(courseId)+'). Its pages are kept for reference and are read-only.'):null;
// Current courses first in the order courses.list gives, then past terms newest first.
export const sortedCourses=()=>[...(S.aux.courses||[])].map((c,n)=>[c,n]).sort((a,b)=>(S.rank.get(a[0].course_id)||0)-(S.rank.get(b[0].course_id)||0)||a[1]-b[1]).map(x=>x[0]);
// Each course keeps one colour of the Classquatch palette on every page (cards, dots, trays).
export const PALETTE=8;
export function courseColor(id){const n=sortedCourses().findIndex(c=>c.course_id===id);return 'tone-'+((n<0?0:n)%PALETTE);}
export const courseDot=id=>el('span',{class:'cq-course-dot '+courseColor(id),'aria-hidden':'true'});

// ---- Chips ----
export function statusChip(i){
 if(i.item_status==='missing')return el('span',{class:'cq-chip warn'},'Missing');
 if(i.late)return el('span',{class:'cq-chip warn'},'Late');
 if(i.item_status==='graded')return el('span',{class:'cq-chip good'},'Graded');
 if(i.item_status==='excused')return el('span',{class:'cq-chip good'},'Excused');
 if(i.item_status==='submitted')return el('span',{class:'cq-chip'},'Submitted');
 return null;
}
export const chip=(text,kind='')=>el('span',{class:('cq-chip '+kind).trim()},text);
export const warn=t=>el('span',{class:'tag warn'},t),good=t=>el('span',{class:'tag good'},t);

// ---- Index rows (67 px) under collapsible grey group headers ----
export const ROW_ICON={assignment:'assignment',quiz:'quiz',discussion:'discussion',course_event:'event'};
export function metaParts(i){
 const d=i.dates,out=[];
 if(i.availability==='upcoming'&&d.available_from)out.push(['Opens',short(d.available_from)]);
 else if(i.availability==='locked')out.push(['Closed','']);
 else if(d.available_until)out.push(['Open until',short(d.available_until)]);
 if(d.due_at)out.push(['Due',short(d.due_at,'by')+(i.override_source?' (your date)':'')]);
 if(i.points!=null)out.push(['',pts(i.points)]);
 return out;
}
const sep=()=>el('span',{class:'sep','aria-hidden':'true'},'|');
export function itemRow(i,{course=false,attrs={},meta=null,end=null}={}){
 const m=meta||metaParts(i);
 return el('li',{class:'cq-row'+(end?' with-end':''),'data-record-id':i.id,'data-kind':i.kind,...attrs,onclick:e=>{if(!e.target.closest('a,button'))go(itemPath(i));}},
  el('span',{class:'cq-row-icon'},icon(ROW_ICON[i.kind]||'assignment',22)),
  el('div',{class:'cq-row-main'},link(itemPath(i),{class:'cq-row-title'},i.title),
   el('div',{class:'cq-row-meta'},course?[el('b',{},i.course_code),sep()]:[],
    m.map(([k,v],n)=>[n?sep():null,k?el('b',{},k):null,v?el('span',{},v):null]),end?null:statusChip(i))),
  end?el('div',{class:'cq-row-end'},end):null);
}
export function group(id,title,rows,end){
 const key='group-'+id,closed=store.get(key)==='closed';
 const list=el('ul',{class:'cq-rows',hidden:closed},rows);
 const head=el('button',{type:'button',class:'cq-group-toggle','aria-expanded':String(!closed),'aria-controls':key,onclick:()=>{const open=list.hidden;list.hidden=!open;head.setAttribute('aria-expanded',String(open));store.set(key,open?null:'closed');}},
  icon('caret',16,'cq-caret'),title);
 list.id=key;
 return el('section',{class:'cq-group','data-group-id':id},el('div',{class:'cq-group-head'},el('h2',{},head),end?el('span',{class:'cq-group-end'},end):null),list);
}

// ---- Facts block between rules (detail pages) ----
// Instructions as paragraphs. A lab's closing data series ("Data: USGS 06752260 (Cache la Poudre River at Fort Collins, CO), daily
// mean discharge in ft3/s: 2025-08-04 63.5; …") shows as a small table under the text; anything else stays as written.
const SERIES=/\s*Data: USGS (\d+) \(([^()]*)\), daily mean discharge in ft3\/s: ((?:\d{4}-\d\d-\d\d \d+(?:\.\d+)?; )*\d{4}-\d\d-\d\d \d+(?:\.\d+)?)\.$/;
export function prose(text){
 const m=SERIES.exec(text),body=m?text.slice(0,m.index):text;
 const rows=m?m[3].split('; ').map(x=>x.split(' ')):[];
 return el('div',{class:'cq-prose'},body.split(/\n{2,}/).map(t=>el('p',{},t)),
  m?el('table',{class:'cq-table cq-series','data-series':m[1]},el('caption',{},'Daily mean discharge, USGS '+m[1]+' ('+m[2]+')'),
   el('thead',{},el('tr',{},el('th',{scope:'col'},'Date'),el('th',{scope:'col'},'Discharge (ft³/s)'))),
   el('tbody',{},rows.map(([d,v])=>el('tr',{},el('td',{'data-date':d},longDay(d)),el('td',{},v))))):null);
}
export const factLine=(...pairs)=>el('li',{},pairs.filter(Boolean).map(([k,v,attrs])=>el('span',{class:'cq-fact',...(attrs||{})},el('b',{},k),' ',el('span',{},v))));
export function availability(d){
 if(d.available_from&&d.available_until)return short(d.available_from)+' – '+short(d.available_until);
 if(d.available_until)return 'until '+short(d.available_until);
 if(d.available_from)return 'after '+short(d.available_from);
 return 'Always';
}
export const ownDue=i=>!!(i.override_source&&i.base_dates.due_at!==i.dates.due_at);
export function dueFact(i){
 const own=ownDue(i);
 return el('span',{},short(i.dates.due_at,'by')||'No due date',own?el('small',{class:'cq-own'},' Your date ('+(i.override_source==='extension'?'approved extension':'set by your instructor')+'); class due date '+short(i.base_dates.due_at,'by')):null);
}

// ---- Forms and messages ----
export const field=(label,input,help)=>el('label',{class:'field'},el('span',{},label),help?el('small',{},help):null,input);
export const pick=(attrs,options,value,onchange)=>el('select',{...attrs,onchange:e=>onchange(e.target.value)},options.map(([v,l])=>el('option',{value:v,...(v===value?{selected:true}:{})},l)));
// A refusal is worded for the student (messages.js) with what the page knows; its code stays in data-code.
export const showError=(box,e,context)=>{box.textContent=messageOf(e,context);box.dataset.code=e.code||'request_failed';
 if(e.code&&needsReload(e.code))box.append(' ',el('button',{type:'button',class:'link','data-action':'reload',onclick:()=>render()},'Reload page'));};
export const takeFlash=()=>{const f=S.flash;S.flash=null;return f;};

// ---- Month calendar (sidebar): weeks start on Monday like the Calendar; today, due days and the shown week marked ----
export function miniCalendar(items,{week=null}={}){
 const today=ymd(S.aux.as_of),month=S.miniMonth||(week||today).slice(0,7);
 const first=month+'-01',start=mondayOf(first);
 const due=new Set(items.filter(i=>i.dates.due_at).map(i=>ymd(i.dates.due_at)));
 const move=n=>{const d=new Date(first+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);S.miniMonth=d.toISOString().slice(0,7);render();};
 const days=[];for(let n=0;n<42;n++){const d=addDays(start,n);if(n>=35&&d.slice(0,7)!==month)break;days.push(d);}
 return el('section',{class:'cq-mini','data-aside':'mini-calendar'},
  el('div',{class:'cq-mini-head'},el('button',{type:'button',class:'cq-icon-button','aria-label':'Previous month','data-action':'mini-prev',onclick:()=>move(-1)},icon('back',18)),
   el('h2',{},new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(first+'T12:00:00Z'))),
   el('button',{type:'button',class:'cq-icon-button','aria-label':'Next month','data-action':'mini-next',onclick:()=>move(1)},icon('chevron',18))),
  el('div',{class:'cq-mini-grid'},['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>el('span',{class:'dow','aria-hidden':'true'},d)),
   days.map(d=>link('/calendar?week='+mondayOf(d),{class:'day'+(d.slice(0,7)!==month?' other':'')+(d===today?' today':'')+(due.has(d)?' has-due':'')+(week&&mondayOf(d)===week?' in-week':''),
    'aria-label':'Week of '+longDay(mondayOf(d))+': '+longDay(d)+(d===today?', today':'')+(due.has(d)?', work due':''),...(week&&d===week?{'aria-current':'date'}:{})},String(+d.slice(8))))));
}

// ---- Opening work and notices ----
export function openItem(id,kind){const it=S.records.find(i=>i.id===id);if(kind==='quiz')store.set('attempt',null);return go(it&&kind!=='course_event'?itemPath(it):'/calendar');}
export function openNotice(n){
 const c='/courses/'+enc(n.course_id);
 if(n.route_id==='grades'){S.whatIf=null;return go(c+'/grades');}
 if(n.route_id==='course')return go(c);
 if(n.route_id==='announcements')return go(c+'/announcements/'+enc(n.object_id));
 const ext=(S.aux.extensions||[]).find(x=>x.extension_id===n.object_id),item=S.records.find(i=>i.id===(ext?ext.item_id:n.object_id));
 if(item)return openItem(item.id,item.kind);
 return go(n.route_id==='calendar'?'/calendar':c);
}
export const NOTICE_ICON={grade_posted:'grades',due_date_changed:'calendar',extension_decided:'clock',announcement_posted:'announcement'};
