// All courses (/courses): current courses and past terms, with the official grade of each concluded course.
import {el,link} from '/src/shell.js';
import {enc} from '/src/state.js';
import {termName,courseDot,sortedCourses,chip} from '/src/components.js';

const teachers=c=>c.instructors.filter(p=>p.role==='instructor'||p.role==='teaching_assistant').map(p=>p.display_name+(p.role==='teaching_assistant'?' (TA)':'')).join(', ')||'—';
export function courseTable(rows,{past=false,caption}){
 return el('table',{class:'cq-table cq-course-table','data-list':past?'past-courses':'current-courses'},el('caption',{class:'cq-sr'},caption),
  el('thead',{},el('tr',{},['Course','Term','Taught by','Status',past?'Official grade':'Grade'].map(h=>el('th',{scope:'col'},h)))),
  el('tbody',{},rows.map(c=>el('tr',{'data-record-id':c.course_id,'data-status':c.course_status},
   el('th',{scope:'row','data-label':'Course'},el('span',{class:'cq-course-cell'},courseDot(c.course_id),link('/courses/'+enc(c.course_id),{},c.code+': '+c.title))),
   el('td',{'data-label':'Term'},termName(c.course_id)),
   el('td',{'data-label':'Taught by'},teachers(c)),
   el('td',{'data-label':'Status'},past?chip('Concluded'):chip('Active','good')),
   el('td',{'data-label':past?'Official grade':'Grade','data-official':c.official_final_grade||''},past?(c.official_final_grade?el('strong',{class:'cq-letter'},c.official_final_grade):el('span',{class:'cq-muted'},'Not posted')):link('/courses/'+enc(c.course_id)+'/grades',{},'See grades'))))));
}

export function coursesPage(){
 const cs=sortedCourses(),cur=cs.filter(c=>c.course_status!=='concluded'),past=cs.filter(c=>c.course_status==='concluded');
 return {crumbs:[['All courses']],main:el('div',{class:'cq-doc wide','data-view':'all-courses'},
  el('div',{class:'cq-page-head'},el('h1',{},'All courses')),
  el('div',{id:'records',class:'cq-course-lists'},
   el('h2',{class:'cq-section-title'},'Current courses ',el('span',{class:'cq-muted'},'('+cur.length+')')),
   cur.length?courseTable(cur,{caption:'Current courses'}):el('p',{class:'soon'},'You have no current courses.'),
   el('h2',{class:'cq-section-title'},'Past terms ',el('span',{class:'cq-muted'},'('+past.length+')')),
   past.length?[el('p',{class:'cq-note'},'Concluded courses stay open to read; their grades are the official final grades the university recorded.'),courseTable(past,{past:true,caption:'Past terms'})]:el('p',{class:'soon'},'No past terms yet.')))};
}
