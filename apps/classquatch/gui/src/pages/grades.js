// Grades: one course's items with what-if (/courses/:id/grades) and every course's grade (/grades).
import {el,link,icon,has,call as hostCall,go} from '/src/shell.js';
import {S,T,enc,render,itemPath} from '/src/state.js';
import {short,num,pct,plural,pts,KIND} from '/src/format.js';
import {courseOf,termName,courseDot,sortedCourses,readOnlyNote,concluded,chip,showError,courseCrumb} from '/src/components.js';

const ARRANGE=[['group','Group'],['due','Due date'],['title','Title']];
const letterOf=v=>v.letter?' ('+v.letter+')':'';
const studentName=()=>S.aux.account?.student.preferred_name||S.aux.account?.student.name||'you';

function courseSelect(cid){
 const cs=sortedCourses(),cur=cs.filter(c=>c.course_status!=='concluded'),past=cs.filter(c=>c.course_status==='concluded');
 const terms=[...new Set(past.map(c=>termName(c.course_id)))];
 const opt=c=>el('option',{value:c.course_id,...(c.course_id===cid?{selected:true}:{})},c.code+': '+c.title);
 return el('select',{id:'grades-course','data-filter':'grades-course',onchange:e=>go('/courses/'+enc(e.target.value)+'/grades')},
  el('optgroup',{label:'Current courses'},cur.map(opt)),terms.map(t=>el('optgroup',{label:t},past.filter(c=>termName(c.course_id)===t).map(opt))));
}
function arrangeSelect(p){
 return el('select',{id:'grades-arrange','data-filter':'grades-arrange',onchange:e=>go('/courses/'+enc(p.cid)+'/grades'+(e.target.value==='group'?'':'?arrange='+e.target.value))},
  ARRANGE.map(([v,l])=>el('option',{value:v,...(v===(p.arrange||'group')?{selected:true}:{})},l)));
}

function statusCell(i){
 const out=[];
 if(i.grade_status==='missing')out.push(chip('Missing','warn'));
 if(i.grade_status==='hidden')out.push(el('span',{class:'cq-chip',title:'Hidden by the instructor'},'Hidden'));
 if(i.grade_status==='excused')out.push(chip('Excused','good'));
 if(i.late)out.push(chip('Late','warn'));
 if(i.dropped)out.push(chip('Dropped'));
 if(i.what_if)out.push(chip('What-if','what'));
 const ded=i.late_deduction?el('small',{class:'cq-deduction'},'− '+pts(i.late_deduction)+', '+plural(i.days_late,'day')+' late'):null;
 return [out.length?el('span',{class:'cq-chips'},out):null,ded];
}
// The score out of the points as one line of text: "16 / 20", "– / 20" or "Excused".
function scoreText(i){
 if(i.grade_status==='excused')return 'Excused';
 return (i.score==null?'–':num(i.score))+(i.points!=null?' / '+num(i.points):'');
}

export async function courseGradesPage(p){
 const c=courseOf(p.cid);
 if(!c)return {crumbs:[['Grades']],main:el('div',{class:'cq-doc'},el('h1',{},'Course not found'),el('p',{},'There is no course with this address. '),link('/grades',{},'See all your grades'))};
 if(S.whatIf&&S.whatIf.course_id!==c.course_id)S.whatIf=null;
 const r=await hostCall(T+'grades.get',{id:c.course_id}),wi=S.whatIf,g=wi?wi.grades:r.grades;
 const groups=new Map(g.groups.map(x=>[x.group_id,x])),records=new Map(S.records.map(i=>[i.id,i])),inputs=new Map();
 const scenario=id=>wi?.scenarios.find(s=>s.item_id===id);
 const dueOf=i=>records.get(i.item_id)?.dates.due_at||null;
 const arrange=p.arrange==='due'?(a,b)=>(Date.parse(dueOf(a))||Infinity)-(Date.parse(dueOf(b))||Infinity)||a.title.localeCompare(b.title)
  :p.arrange==='title'?(a,b)=>a.title.localeCompare(b.title):null;
 const items=arrange?[...g.items].sort(arrange):g.items;
 const past=concluded(c.course_id),canWhatIf=has(T+'grades.what_if')&&!past;
 const alert=el('p',{role:'alert',class:'form-error'});
 // What-if: a Score cell opens a small editor when clicked; the totals then show what the scores would give.
 const editor=(i,s)=>{
  const score=el('input',{type:'number',step:'any',inputmode:'decimal',class:'whatif','data-whatif':i.item_id,'aria-label':'What-if score for '+i.title,placeholder:i.points!=null?'of '+num(i.points):'',...(s&&s.score!=null?{value:String(s.score)}:{}),
   onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();calc.click();}if(e.key==='Escape'){e.preventDefault();render();}}});
  const exc=el('input',{type:'checkbox','data-whatif-excused':i.item_id,'aria-label':'Excuse '+i.title+' (what-if)',...(s&&s.excused?{checked:true}:{})});
  inputs.set(i.item_id,{score,exc});
  return el('span',{class:'cq-whatif-editor'},score,el('label',{class:'cq-excuse'},exc,'Excused'));
 };
 const scoreCell=i=>{
  const s=scenario(i.item_id),text=scoreText(i);
  if(!canWhatIf)return text;
  if(s)return editor(i,s);
  const open=el('button',{type:'button',class:'cq-score-edit','data-whatif-open':i.item_id,'aria-label':'Score '+text+'. Try a what-if score for '+i.title,onclick:e=>{
   const cell=e.currentTarget.closest('td'),ed=editor(i,null);cell.replaceChildren(ed);ed.querySelector('input').focus();}},el('span',{},text),icon('edit',14,'cq-pencil'));
  return open;
 };
 const row=i=>{
  const it=records.get(i.item_id);
  return el('tr',{'data-grade-item':i.item_id,'data-status':i.grade_status,class:[i.what_if?'what-if':'',i.dropped?'dropped':''].join(' ').trim()||null},
   el('th',{scope:'row','data-label':'Name'},it&&it.kind!=='course_event'?link(itemPath(it),{class:'cq-grade-title'},i.title):el('span',{class:'cq-grade-title'},i.title),
    el('small',{},(i.group_id?groups.get(i.group_id)?.name||'':KIND[i.kind]||''))),
   el('td',{'data-label':'Due'},dueOf(i)?short(dueOf(i),'by'):'—'),
   el('td',{'data-label':'Status'},statusCell(i)),
   el('td',{'data-label':'Score',class:'num'+(i.grade_status==='excused'?' excused':'')},scoreCell(i)));
 };
 const table=el('table',{class:'cq-table cq-grades-table items'},el('caption',{class:'cq-sr'},'Grades for '+c.code),
  el('thead',{},el('tr',{},['Name','Due','Status','Score'].map((h,n)=>el('th',{scope:'col',class:n===3?'num':null},h)))),
  el('tbody',{},items.map(row)),
  el('tfoot',{},el('tr',{class:'cq-grand-total'},el('th',{scope:'row',colspan:'3'},'Total'),el('td',{class:'num'},el('strong',{},pct(g.current.percent)),el('small',{},num(g.current.points_earned)+' / '+num(g.current.points_possible)+' pts')))));
 // The groups, their weights, scores and dropped work sit in the sidebar.
 const groupTable=el('table',{class:'cq-table groups'},el('caption',{class:'cq-sr'},'Assignment groups'),
  el('thead',{},el('tr',{},['Group','Score','Dropped'].map(h=>el('th',{scope:'col'},h)))),
  el('tbody',{},g.groups.map(x=>el('tr',{'data-group':x.group_id},el('th',{scope:'row','data-label':'Group'},x.name,x.weight!=null?el('small',{},pct(x.weight)+' of the grade'):null),
   el('td',{'data-label':'Score',class:'num'},pct(x.current_percent)),
   el('td',{'data-label':'Dropped'},x.dropped_item_ids.map(id=>g.items.find(i=>i.item_id===id)?.title||id).join(', ')||'—')))));

 const calc=el('button',{type:'button',class:'primary','data-action':'what-if',onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
  const scenarios=[];for(const [item_id,{score,exc}] of inputs){if(exc.checked)scenarios.push({item_id,excused:true});else if(score.value!=='')scenarios.push({item_id,score:Number(score.value)});}
  if(!scenarios.length)throw Error('Select a score in the Score column and enter a what-if score first.');
  const res=await hostCall(T+'grades.what_if',{id:c.course_id,scenarios});S.whatIf={course_id:c.course_id,scenarios,grades:res.grades};render();
 }catch(e){
  // An out-of-range score is named with its item and points, as the page knows them.
  const bad=g.items.find(i=>{const v=inputs.get(i.item_id);if(!v||v.exc.checked||v.score.value==='')return false;const x=Number(v.score.value);return !(x>=0&&(i.points==null||x<=i.points));});
  showError(alert,e,bad?{item:bad.title,points:bad.points==null?null:num(bad.points)}:{});
 }}},'Show what-if');
 const clear=el('button',{type:'button','data-action':'clear-what-if',onclick:()=>{S.whatIf=null;render();}},'Back to real scores');
 const official=g.official_final_grade||c.official_final_grade;
 const figure=(id,label,value,note)=>el('div',{class:'cq-figure'+(id==='current'?' main':''),'data-figure':id},el('span',{class:'cq-figure-label'},label),el('strong',{},value),note?el('small',{},note):null);
 const state={'data-course':c.course_id,'data-what-if':String(!!wi)};
 const totals=el('section',{class:'cq-aside-box cq-totals','data-aside':'grade-totals',...state},
  el('h2',{},wi?'What-if total':'Total'),
  figure('current','Current grade',pct(g.current.percent)+letterOf(g.current),num(g.current.points_earned)+' of '+num(g.current.points_possible)+' points, graded work only'),
  el('div',{class:'cq-figure cq-figure-minor','data-figure':'final'},el('span',{class:'cq-figure-label'},'Counting ungraded work as zero'),el('strong',{},pct(g.final.percent)+letterOf(g.final))),
  past||official?figure('official','Official grade',official||'—',official?'Recorded by the university':'Not recorded'):null,
  canWhatIf?el('p',{class:'cq-aside-note'},'Select a score to try a what-if score, then show the total it would give. Nothing is saved.'):null,
  alert,
  canWhatIf?el('div',{class:'row-actions'},calc,wi?clear:null):null);
 const groupsBox=el('section',{class:'cq-aside-box','data-aside':'weights'},
  el('h2',{},'Assignment groups'),
  el('p',{class:'cq-aside-note'},g.basis==='weighted'?'Each group counts for its share of the grade.':'Every point counts the same.'),groupTable);

 const main=el('div',{class:'cq-grades',...state},
  el('div',{class:'cq-page-head'},el('h1',{},'Grades for '+studentName())),
  el('div',{class:'cq-grade-tools'},
   el('label',{class:'cq-select-field'},el('span',{},'Course'),courseSelect(c.course_id)),
   el('label',{class:'cq-select-field'},el('span',{},'Sort by'),arrangeSelect(p))),
  readOnlyNote(c.course_id),
  wi?el('p',{class:'notice what',role:'status'},'Showing what-if totals for '+plural(wi.scenarios.length,'hypothetical score')+'. Nothing is saved.'):null,
  g.items.length?el('div',{class:'cq-table-scroll'},table):el('p',{class:'soon'},'No graded work in this course yet.'));
 return {crumbs:[courseCrumb(c.course_id),['Grades']],main,mainClass:'wide-pad',aside:el('div',{},totals,groupsBox),asideLabel:'Grade totals',asideFirst:true};
}

// Every course's grade: current courses with the computed figures, past terms with the official grade.
export async function allGradesPage(){
 const cs=sortedCourses(),cur=cs.filter(c=>c.course_status!=='concluded'),past=cs.filter(c=>c.course_status==='concluded');
 const figures=has(T+'grades.get')?await Promise.all(cur.map(c=>hostCall(T+'grades.get',{id:c.course_id}).then(r=>r.grades,()=>null))):cur.map(()=>null);
 const cell=v=>v&&v.percent!=null?pct(v.percent)+letterOf(v):'—';
 const courseCell=c=>el('th',{scope:'row','data-label':'Course'},el('span',{class:'cq-course-cell'},courseDot(c.course_id),link('/courses/'+enc(c.course_id)+'/grades',{},c.code+': '+c.title)));
 return {crumbs:[['Grades']],main:el('div',{class:'cq-doc wide','data-view':'all-grades'},
  el('div',{class:'cq-page-head'},el('h1',{},'Grades for '+studentName())),
  el('h2',{class:'cq-section-title'},'Current courses'),
  el('table',{class:'cq-table cq-course-table','data-list':'current-grades'},el('thead',{},el('tr',{},['Course','Term','Current grade','Final grade'].map(h=>el('th',{scope:'col'},h)))),
   el('tbody',{},cur.map((c,n)=>el('tr',{'data-grade-course':c.course_id},courseCell(c),el('td',{'data-label':'Term'},termName(c.course_id)),
    el('td',{'data-label':'Current grade'},el('strong',{},cell(figures[n]?.current))),el('td',{'data-label':'Final grade'},cell(figures[n]?.final)))))),
  past.length?[el('h2',{class:'cq-section-title'},'Past terms'),
   el('table',{class:'cq-table cq-course-table','data-list':'past-grades'},el('thead',{},el('tr',{},['Course','Term','Official grade'].map(h=>el('th',{scope:'col'},h)))),
    el('tbody',{},past.map(c=>el('tr',{'data-grade-course':c.course_id,'data-status':'concluded'},courseCell(c),el('td',{'data-label':'Term'},termName(c.course_id)),
     el('td',{'data-label':'Official grade','data-official':c.official_final_grade||''},c.official_final_grade?el('strong',{class:'cq-letter'},c.official_final_grade):el('span',{class:'cq-muted'},'Not posted'))))))]:null,
  el('p',{class:'cq-note'},'Current and final grades are computed from the work graded so far; the final grade counts ungraded work as zero.'))};
}
