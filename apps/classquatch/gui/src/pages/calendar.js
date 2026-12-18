// Calendar: a Monday-to-Sunday week in the site's time zone. Quiz windows run across the days they cover; each day
// lists its due dates and class events one by one in time order. Sidebar: the month with the shown week marked, a
// checkbox per current course, and the week's calendar files (.ics) for deadline groups and class events.
import {el,link,icon,has,call as hostCall,download} from '/src/shell.js';
import {S,T,store,itemPath,render} from '/src/state.js';
import {short,clockOf,parts,zoned,ymd,addDays,mondayOf,plural,bytesOf} from '/src/format.js';
import {courseColor,miniCalendar,inTerm,showError,chip,sortedCourses} from '/src/components.js';

let shownWeek=null;
const hidden=()=>{try{return new Set(JSON.parse(store.get('cal-hidden')||'[]'));}catch{return new Set();}};
const dayLabel=d=>new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const monthDay=(d,year)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
function rangeTitle(week){
 const end=addDays(week,6),y=week.slice(0,4)!==end.slice(0,4);
 return monthDay(week,y)+' – '+(week.slice(5,7)===end.slice(5,7)&&!y?String(+end.slice(8)):monthDay(end))+', '+end.slice(0,4);
}
const time=iso=>clockOf(parts(iso));
const ENTRY_ICON={due:'assignment',initial_post:'discussion',replies:'discussion',quiz_window:'quiz',course_event:'event'};

export async function calendarPage(p){
 const now=mondayOf(ymd(S.aux.as_of));
 const asked=/^\d{4}-\d\d-\d\d$/.test(p.week||'')&&!Number.isNaN(Date.parse(p.week+'T12:00:00Z'))?p.week:null;
 const week=asked?mondayOf(asked):now;
 if(asked&&asked!==week)history.replaceState(null,'','/calendar?week='+week);
 if(week!==shownWeek){shownWeek=week;S.miniMonth=null;}
 const from=zoned(week+'T00:00'),to=zoned(addDays(week,7)+'T00:00');
 const r=await hostCall(T+'calendar.list',{from,to});
 const off=hidden(),visible=c=>!off.has(c);
 const alert=el('p',{role:'alert',class:'form-error','data-alert':'calendar'});
 const ics=(id,name)=>has(T+'calendar.ics')?el('button',{type:'button',class:'cq-ics','data-ics':id,'aria-label':'Download a calendar file for '+name,onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
  const f=(await hostCall(T+'calendar.ics',{id})).file;download(f.filename,f.mime_type,bytesOf(f.base64));
 }catch(e){showError(alert,e,{what:'calendar'});}}},icon('download',14),'.ics'):null;
 const byId=new Map(S.records.map(i=>[i.id,i]));
 const days=[0,1,2,3,4,5,6].map(n=>addDays(week,n)),today=ymd(S.aux.as_of),col=d=>days.indexOf(d);
 const entryOf=(g,x)=>r.entries.find(e=>e.group_id===g.group_id&&e.item_id===x.item_id&&e.entry_type===x.checkpoint);

 // Quiz windows (and anything else that spans days) run across the strip above the days, one line each: the bar's
 // extent shows the days, the text its title and when it closes; the full range is in its tooltip.
 const spans=r.entries.filter(e=>!e.group_id&&e.entry_type==='quiz_window'&&visible(e.course_id));
 const strip=spans.map(e=>{
  const a=Math.max(0,col(ymd(e.start))<0?0:col(ymd(e.start))),endDay=e.end?ymd(e.end):ymd(e.start),b=endDay>days[6]?6:Math.max(a,col(endDay));
  const it=byId.get(e.item_id),range=short(e.start)+(e.end?' – '+short(e.end):''),label=e.course_code+' '+e.title;
  const when=e.end?'until '+(ymd(e.end)===ymd(e.start)?time(e.end):short(e.end)):time(e.start);
  return el('div',{class:'cq-span '+courseColor(e.course_id)+' cs-'+(a+1)+' ce-'+(b+2),'data-entry':e.item_id+':'+e.entry_type,title:label+', open '+range},
   icon('quiz',16),it?link(itemPath(it),{class:'cq-span-title','aria-label':label+', open '+range},label):el('span',{class:'cq-span-title'},label),
   el('span',{class:'cq-span-when','aria-hidden':'true'},when));
 });

 // Each day lists its items one by one in time order: a due date (in its deadline group) or a class event.
 const dueBlock=(g,x,e)=>{
  const it=byId.get(x.item_id),kind=e&&e.kind==='quiz'?'quiz_window':x.checkpoint;
  return el('section',{class:'cq-cal-block '+courseColor(e?e.course_id:it?.course_id),'data-entry':x.item_id+':'+x.checkpoint,'data-in-group':g.group_id,'data-at':g.due_at},
   el('p',{class:'cq-cal-time'},icon(ENTRY_ICON[kind]||'assignment',14),time(g.due_at)),
   el('p',{class:'cq-cal-title'},it?link(itemPath(it),{},x.label):x.label),
   e&&e.overridden?el('small',{class:'cq-cal-own'},'Your date'+(e.base_at?'; class date '+short(e.base_at,'by'):'')):null);
 };
 const eventBlock=e=>el('section',{class:'cq-cal-block event '+courseColor(e.course_id),'data-entry':e.item_id+':'+e.entry_type,'data-at':e.start,title:e.title+', '+time(e.start)+(e.end?' – '+time(e.end):'')},
  el('p',{class:'cq-cal-time'},icon('event',14),time(e.start)),
  el('p',{class:'cq-cal-title'},e.course_code+' '+e.title),e.location?el('p',{class:'cq-cal-where'},e.location):null);
 const shownGroups=r.groups.filter(g=>{const rows=g.entries.map(x=>entryOf(g,x));return !g.entries.length||rows.some(e=>!e||visible(e.course_id));});
 const singles=r.entries.filter(e=>!e.group_id&&e.entry_type!=='quiz_window'&&visible(e.course_id));
 const dayItems=d=>[...r.groups.filter(g=>ymd(g.due_at)===d&&g.group_status!=='cancelled').flatMap(g=>g.entries.map(x=>[x,entryOf(g,x)]).filter(([,e])=>!e||visible(e.course_id)).map(([x,e])=>[g.due_at,dueBlock(g,x,e)])),
  ...singles.filter(e=>(ymd(e.start)<week?week:ymd(e.start))===d).map(e=>[e.start,eventBlock(e)])]
  .sort((a,b)=>Date.parse(a[0])-Date.parse(b[0])).map(x=>x[1]);
 const columns=days.map(d=>{const items=dayItems(d);return el('div',{class:'cq-week-day'+(d===today?' today':''),'data-day':d,role:'listitem','aria-label':dayLabel(d)+' '+monthDay(d)},
  el('h2',{class:'cq-week-head'},el('span',{class:'cq-week-num'},String(+d.slice(8))),el('span',{class:'cq-week-dow'},dayLabel(d)),el('span',{class:'cq-week-month'},monthDay(d).split(' ')[0])),
  el('div',{class:'cq-week-items'},items.length?items:el('p',{class:'cq-week-none cq-sr'},'Nothing scheduled')));});
 const anyShown=strip.length||columns.some(c=>!c.querySelector('.cq-week-none'));

 // Calendar files: this week's deadline groups (deadlines in the same minute share one file) and class events.
 const groupRow=g=>{
  const cancelled=g.group_status==='cancelled',n=g.entries.map(x=>entryOf(g,x)).filter(e=>!e||visible(e.course_id)).length;
  return el('li',{class:'cq-file-row'+(cancelled?' cancelled':''),'data-group':g.group_id,'data-sequence':String(g.sequence),'data-at':g.due_at},
   el('div',{},el('strong',{},dayLabel(ymd(g.due_at))+' '+monthDay(ymd(g.due_at))+', '+time(g.due_at)),
    el('small',{},cancelled?'Nothing due any more':plural(n,'deadline')),cancelled?chip('Cancelled'):g.sequence>1?chip('Updated'):null),
   ics(g.group_id,'the '+time(g.due_at)+' deadlines on '+monthDay(ymd(g.due_at))));
 };
 const eventRow=e=>el('li',{class:'cq-file-row','data-file-event':e.item_id},el('div',{},el('strong',{},e.title),el('small',{},short(e.start))),ics(e.item_id,e.title));
 const files=el('section',{class:'cq-aside-box','data-aside':'calendar-files'},el('h2',{},'Calendar files'),
  shownGroups.length||singles.some(e=>e.entry_type==='course_event')?el('ul',{class:'cq-files-list'},shownGroups.map(groupRow),singles.filter(e=>e.entry_type==='course_event').map(eventRow))
   :el('p',{class:'soon'},'No deadlines or class events this week.'),
  el('p',{class:'cq-aside-note'},'A file adds the deadlines or the event to your own calendar app. When the work changes, the file is updated; one with nothing left downloads as cancelled.'));

 const nav=el('div',{class:'cq-cal-toolbar'},
  link('/calendar?week='+now,{class:'cq-button','data-action':'week-today',...(week===now?{'aria-current':'date'}:{})},'Today'),
  el('div',{class:'cq-arrows'},link('/calendar?week='+addDays(week,-7),{class:'cq-button cq-arrow','data-action':'week-prev','aria-label':'Previous week'},icon('back',18)),
   link('/calendar?week='+addDays(week,7),{class:'cq-button cq-arrow','data-action':'week-next','aria-label':'Next week'},icon('chevron',18))),
  el('h1',{class:'cq-cal-title-range'},rangeTitle(week)),
  el('p',{class:'cq-cal-zone'},'Weeks run Monday to Sunday'));

 const main=el('div',{class:'cq-calendar','data-calendar':week,'data-from':from,'data-to':to},
  nav,alert,
  el('div',{class:'cq-week'},
   strip.length?el('div',{class:'cq-week-strip','aria-label':'Open quiz windows'},strip):null,
   el('div',{class:'cq-week-grid',role:'list'},columns)),
  !anyShown?el('p',{class:'cq-empty'},off.size?'Nothing scheduled this week in the courses shown.':'Nothing due and no class events this week.'):null);

 const current=sortedCourses().filter(c=>c.course_status!=='concluded');
 const toggles=el('section',{class:'cq-aside-box','data-aside':'course-calendars'},el('h2',{},'Course calendars'),
  el('ul',{class:'cq-cal-courses'},current.map(c=>el('li',{},el('label',{class:'cq-check '+courseColor(c.course_id)},
   el('input',{type:'checkbox','data-course-toggle':c.course_id,...(visible(c.course_id)?{checked:true}:{}),onchange:e=>{
    const s=hidden();e.target.checked?s.delete(c.course_id):s.add(c.course_id);store.set('cal-hidden',s.size?JSON.stringify([...s]):null);render();}}),
   el('span',{class:'cq-check-box','aria-hidden':'true'}),el('span',{},c.code+' ',el('small',{},c.title)))))));
 const aside=el('div',{},miniCalendar(S.records.filter(i=>inTerm(i.course_id)&&i.kind!=='course_event'),{week}),toggles,files);
 return {crumbs:[['Calendar']],main,mainClass:'wide-pad',aside,asideLabel:'Month and course calendars'};
}
