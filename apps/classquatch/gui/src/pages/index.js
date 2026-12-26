// Assignments and Quizzes index pages (grouped rows).
import {el,icon,has,call as hostCall} from '/src/shell.js';
import {S,T,render} from '/src/state.js';
import {num} from '/src/format.js';
import {itemRow,group,readOnlyNote,courseCrumb,sortItems,metaParts} from '/src/components.js';

let byType=false,indexQuery='';
export async function indexPage(p,kind){
 const [course,grades]=await Promise.all([hostCall(T+'courses.get',{id:p.cid}).then(r=>r.course),has(T+'grades.get')?hostCall(T+'grades.get',{id:p.cid}).then(r=>r.grades,()=>null):null]),now=Date.parse(S.aux.as_of);
 // A graded row shows its score where the points are: "17/20 pts".
 const scored=new Map((grades?.items||[]).filter(g=>g.grade_status==='graded'&&g.score!=null).map(g=>[g.item_id,g]));
 const meta=i=>{const g=scored.get(i.id);return metaParts(i).map(([k,v])=>g&&!k&&i.points!=null?[k,num(g.score)+'/'+num(i.points)+' pts']:[k,v]);};
 const all=S.records.filter(i=>i.course_id===p.cid&&i.kind===kind).sort(sortItems);
 const shown=indexQuery?all.filter(i=>i.title.toLowerCase().includes(indexQuery.toLowerCase())):all;
 const due=i=>Date.parse(i.dates.due_at);
 let groups;
 if(byType)groups=course.assignment_groups.map(g=>[g.group_id,g.name,shown.filter(i=>i.group_id===g.group_id),g.weight!=null?g.weight+'% of your grade':null]).filter(g=>g[2].length);
 else{
  const overdue=shown.filter(i=>due(i)<now&&i.availability==='open'&&['not_submitted','missing'].includes(i.item_status));
  const upcoming=shown.filter(i=>due(i)>=now),undated=shown.filter(i=>!i.dates.due_at);
  const past=shown.filter(i=>due(i)<now&&!overdue.includes(i));
  groups=[['overdue','Past due, still open',overdue],['upcoming','Due next',upcoming],['undated','No due date',undated],['past','Earlier work',[...past].reverse()]].filter(g=>g[2].length);
 }
 const filter=el('input',{type:'search',class:'cq-filter','data-filter':'search',placeholder:'Search for '+(kind==='quiz'?'quiz':'assignment'),'aria-label':'Search '+(kind==='quiz'?'quizzes':'assignments'),value:indexQuery,
  onchange:e=>{indexQuery=e.target.value.trim();render();}});
 const mode=(on,label)=>el('button',{type:'button',class:'cq-toggle','aria-pressed':String(byType===on),onclick:()=>{byType=on;render();}},label);
 const label=kind==='quiz'?'Quizzes':'Assignments';
 return {crumbs:[courseCrumb(p.cid),[label]],
  main:el('div',{class:'cq-index'},
   el('h1',{class:'cq-sr'},course.code+' '+label),readOnlyNote(p.cid),
   el('div',{class:'cq-index-tools'},el('label',{class:'cq-filter-wrap'},icon('search',18),filter),el('div',{class:'cq-index-end'},
    // How many the course has in all, as the Discussions index shows (a search narrows the rows, not this count).
    el('p',{class:'cq-index-count','data-figure':'index-count','data-count':String(all.length)},all.length+' '+(kind==='quiz'?(all.length===1?'quiz':'quizzes'):(all.length===1?'assignment':'assignments'))),
    el('div',{class:'cq-toggles',role:'group','aria-label':'Group by'},mode(false,'By due date'),mode(true,'By group')))),
   el('div',{id:'records',class:'cq-groups'},groups.length?groups.map(([id,title,items,end])=>group(id,title,items.map(i=>itemRow(i,{meta:meta(i)})),end)):el('p',{class:'cq-empty'},indexQuery?'No '+label.toLowerCase()+' match “'+indexQuery+'”.':'No '+label.toLowerCase()+' in this course.')))};
}

