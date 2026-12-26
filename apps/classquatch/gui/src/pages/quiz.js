// Quiz page: facts block, instructions, Start attempt while the quiz can take one, your attempts and their answers.
// A running attempt gets its own view: question boxes, and a sidebar with the time left by the site clock.
import {el,link,icon,has,call as hostCall} from '/src/shell.js';
import {S,T,enc,store,render,ui,itemPath} from '/src/state.js';
import {short,num,plural,KEPT,ATT} from '/src/format.js';
import {factLine,prose,availability,dueFact,ownDue,readOnlyNote,concluded,courseCrumb,showError,takeFlash,sortItems} from '/src/components.js';
import {refusalText} from '/src/messages.js';

const scoreOf=(x,points)=>num(x)+' out of '+num(points);
// Why no attempt can start now, in the order the site checks it, or null.
function startBlock(q,now){
 const d=q.dates;
 if(d.available_from&&now<Date.parse(d.available_from))return 'quiz_not_available_yet';
 if(d.available_until&&now>=Date.parse(d.available_until))return 'quiz_closed';
 if(q.attempts_left===0)return 'no_attempts_left';
 return null;
}

export async function quizPage(p){
 const r=await hostCall(T+'quizzes.get',{id:p.id}),q=r.quiz,now=Date.parse(r.as_of);store.set('quiz',q.id);
 const fl=takeFlash();
 const running=q.attempts.find(x=>x.attempt_status==='in_progress');
 let attId=running?running.attempt_id:store.get('attempt');if(!q.attempts.some(x=>x.attempt_id===attId))attId=null;
 const att=attId?(await hostCall(T+'quizzes.attempts.get',{id:attId})).attempt:null;
 const crumbs=[courseCrumb(q.course_id),['Quizzes','/courses/'+enc(q.course_id)+'/quizzes'],[q.title]];
 const flash=fl&&fl.key===q.id?el('p',{class:'notice ok',role:'status'},fl.text):null;
 if(running&&att&&att.attempt_status==='in_progress')return {crumbs,selected:q.id,...takingView(q,att,flash,now)};

 const alert=el('p',{role:'alert',class:'form-error'});
 const allowedN=q.max_attempts==null?null:q.max_attempts+q.extra_attempts;
 const context={what:'quiz',title:q.title,opens:q.dates.available_from,closes:q.dates.available_until,attempts:allowedN};
 const limit=q.time_limit_minutes==null?'None':q.time_multiplier!==1?num(q.effective_time_limit_minutes)+' minutes ('+q.time_limit_minutes+' minutes × '+q.time_multiplier+' for your accommodation)':q.time_limit_minutes+' minutes';
 const allowed=allowedN==null?'Unlimited':String(allowedN)+(q.extra_attempts?' (including '+q.extra_attempts+' extra)':'');
 // Start attempt only while the quiz can take one; used-up attempts show it disabled with the reason, a closed or
 // not-yet-open quiz says so instead.
 const block=startBlock(q,now),canStart=has(T+'quizzes.attempts.start')&&!concluded(q.course_id);
 const start=el('button',{type:'button',class:'primary','data-action':'start-attempt',onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{const s=await ui.perform(T+'quizzes.attempts.start',{id:q.id});store.set('attempt',s.attempt.attempt_id);}catch(e){showError(alert,e,context);}}},'Start attempt '+(q.attempts.length+1));
 const action=!canStart?null:!block?el('div',{class:'cq-actions center'},start)
  :block==='no_attempts_left'?el('div',{class:'cq-actions center'},el('button',{type:'button',class:'primary','data-action':'start-attempt',disabled:true,'aria-describedby':'start-blocked'},'Start attempt'),
   el('p',{class:'cq-lock',id:'start-blocked','data-lock':block},refusalText(block,context)))
  :el('p',{class:'cq-lock','data-lock':block},icon('clock',16),refusalText(block,context));
 const siblings=S.records.filter(i=>i.course_id===q.course_id&&i.kind==='quiz').sort(sortItems),at=siblings.findIndex(i=>i.id===q.id);
 const prev=siblings[at-1],next=siblings[at+1];
 const main=el('article',{class:'cq-doc','data-quiz':q.id},
  flash,readOnlyNote(q.course_id),
  el('h1',{},q.title),
  el('ul',{class:'cq-facts','data-facts':'quiz'},
   ...(ownDue(q)?[factLine(['Due',dueFact(q),{'data-date':'due_at'}]),factLine(['Points',q.points!=null?String(q.points):'—'],['Questions',String(q.question_count)])]
    :[factLine(['Due',dueFact(q),{'data-date':'due_at'}],['Points',q.points!=null?String(q.points):'—'],['Questions',String(q.question_count)])]),
   factLine(['Open',availability(q.dates),{'data-date':'available'}]),
   factLine(['Time limit',limit]),factLine(['Attempts allowed',allowed])),
  el('h2',{},'About this quiz'),
  q.description?prose(q.description):el('p',{class:'soon'},'No instructions.'),
  el('p',{class:'cq-note'},'The '+KEPT[q.kept_score].toLowerCase()+' attempt counts.'),
  action,alert,
  q.attempts.length?el('section',{},el('h2',{},'Your attempts'),el('div',{class:'cq-scroll'},el('table',{class:'cq-table attempts'},el('thead',{},el('tr',{},['Attempt','Status','Started','Time','Score',''].map(h=>el('th',{},h)))),
   el('tbody',{},q.attempts.map(x=>el('tr',{'data-attempt':x.attempt_id,'data-status':x.attempt_status},el('td',{class:'cq-nowrap'},'Attempt '+x.number),el('td',{},ATT[x.attempt_status]),
    el('td',{class:'cq-nowrap'},short(x.started_at)),el('td',{},x.submitted_at?plural(Math.max(1,Math.round((Date.parse(x.submitted_at)-Date.parse(x.started_at))/60000)),'minute'):'ends '+short(x.ends_at)),
    el('td',{class:'cq-nowrap'},x.score!=null?scoreOf(x.score,q.points)+(x.late?' (late)':''):'—'),
    el('td',{},el('button',{type:'button',class:'link','aria-label':'View attempt '+x.number,onclick:()=>{store.set('attempt',x.attempt_id);render();}},'View')))))))):null,
  att?answersPanel(att,q):null,
  el('div',{class:'cq-pager'},prev?link(itemPath(prev),{class:'cq-button','data-action':'previous'},icon('back',14),'Previous'):el('span'),next?link(itemPath(next),{class:'cq-button','data-action':'next'},'Next',icon('chevron',14)):el('span')));
 const aside=el('div',{class:'cq-aside-box','data-aside':'quiz'},el('h2',{},q.attempts.length?'Your results':'Attempts'),
  el('dl',{class:'cq-aside-facts'},
   q.attempts.length?[el('dt',{},'Kept score'),el('dd',{},q.kept_score_value!=null?scoreOf(q.kept_score_value,q.points):'Not scored yet')]:null,
   el('dt',{},'Attempts left'),el('dd',{},q.attempts_left==null?'Unlimited':String(q.attempts_left))));
 return {crumbs,selected:q.id,main,aside,asideLabel:'Your quiz results'};
}

// One question in its own box: a points header, then the choices in a fieldset or a labelled text box.
function questionBox(att,x,n,live,saved,readers){
 const v=saved.get(x.question_id),name='q-'+att.attempt_id+'-'+x.question_id,head='qh-'+att.attempt_id+'-'+x.question_id;
 const header=el('div',{class:'cq-question-head'},el('span',{},'Question '+(n+1)),el('span',{},plural(x.points,'pt')));
 let body;
 if(x.type==='single_choice'||x.type==='multiple_answer'){
  const multi=x.type==='multiple_answer',boxes=x.choices.map(c=>el('input',{type:multi?'checkbox':'radio',name,value:c.choice_id,'data-question':x.question_id,...(live?{}:{disabled:true}),...((multi?(v||[]).includes(c.choice_id):v===c.choice_id)?{checked:true}:{})}));
  body=el('fieldset',{class:'cq-choices'},el('legend',{id:head},x.prompt,multi?el('small',{},' Select all that apply.'):null),x.choices.map((c,i)=>el('label',{class:'choice'},boxes[i],c.text)));
  readers.push(()=>{const on=boxes.filter(b=>b.checked).map(b=>b.value);return [x.question_id,multi?on:on[0]];});
 }else{
  const box=el('input',{type:'text','data-question':x.question_id,'aria-labelledby':head,...(v!=null?{value:String(v)}:{}),...(live?{}:{disabled:true})});
  body=el('div',{class:'cq-choices'},el('p',{id:head},x.prompt),box);readers.push(()=>[x.question_id,box.value.trim()===''?undefined:box.value]);
 }
 return el('section',{class:'question',id:'question-'+(n+1),'data-question-box':x.question_id},header,body);
}

// The answers of a finished attempt, read only.
function answersPanel(att,q){
 const saved=new Map(att.answers.map(x=>[x.question_id,x.value]));
 return el('section',{class:'panel','data-panel':'attempt','data-attempt':att.attempt_id,'data-status':att.attempt_status},
  el('h3',{},'Attempt '+att.number+' · '+ATT[att.attempt_status]),
  el('p',{class:'soon'},'Submitted '+short(att.submitted_at)+' · score '+(att.score!=null?num(att.score):'—')+' of '+num(att.points_possible)+(att.late_deduction?' · late deduction '+num(att.late_deduction):'')+'. Answer keys stay hidden.'),
  ...att.questions.map((x,n)=>questionBox(att,x,n,false,saved,[])));
}

// The running attempt: question boxes with Save and Submit, the time left and the question list in the sidebar.
function takingView(q,att,flash,now){
 const saved=new Map(att.answers.map(x=>[x.question_id,x.value])),readers=[];
 const boxes=att.questions.map((x,n)=>questionBox(att,x,n,true,saved,readers));
 const collect=()=>readers.map(f=>f()).filter(([,v])=>v!==undefined&&!(Array.isArray(v)&&!v.length)).map(([question_id,value])=>({question_id,value}));
 const alert=el('p',{role:'alert',class:'form-error'});
 const save=async refreshAfter=>{const answers=collect();if(!answers.length)throw Error('Answer at least one question first.');return ui.perform(T+'quizzes.attempts.answer',{id:att.attempt_id,answers},{refreshAfter});};
 const saveBtn=el('button',{type:'button','data-action':'save-answers',onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{const r=await save(false);S.flash={key:q.id,text:plural(r.saved,'answer')+' saved. The attempt ends '+short(r.ends_at)+'.'};await ui.refresh();}catch(e){showError(alert,e,{what:'attempt'});}}},'Save answers');
 const submitBtn=el('button',{type:'button',class:'primary','data-action':'submit-attempt',onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
  if(collect().length)await save(true);
  const r=await ui.perform(T+'quizzes.attempts.submit',{id:att.attempt_id},{refreshAfter:false});
  S.flash={key:q.id,text:'Attempt '+att.number+' submitted: '+(r.score!=null?num(r.score)+' of '+num(att.points_possible)+' points':'not scored')+(r.late?' (late)':'')+'.'};await ui.refresh();
 }catch(e){showError(alert,e,{what:'attempt'});}}},'Submit attempt');
 const main=el('article',{class:'cq-doc cq-taking','data-quiz':q.id},flash,
  el('h1',{},q.title),
  el('section',{class:'cq-take','data-panel':'attempt','data-attempt':att.attempt_id,'data-status':att.attempt_status},
   el('p',{class:'cq-take-intro'},'Attempt '+att.number+', started '+short(att.started_at)+'. It ends '+short(att.ends_at)+', and the answers saved by then are submitted.'),
   ...boxes,alert,ui.has(T+'quizzes.attempts.answer')?el('div',{class:'form-actions'},saveBtn,ui.has(T+'quizzes.attempts.submit')?submitBtn:null):null));
 const left=Math.max(0,Math.ceil((Date.parse(att.ends_at)-now)/60000));
 const aside=el('div',{},
  el('section',{class:'cq-aside-box cq-timer','data-aside':'attempt-timer'},el('h2',{},'Time left'),
   el('p',{class:'cq-timer-value'},left>=60?Math.floor(left/60)+' h '+(left%60)+' min':left+' min'),el('p',{class:'cq-note'},'Ends '+short(att.ends_at)+' by the site clock')),
  el('section',{class:'cq-aside-box','data-aside':'questions'},el('h2',{},'Questions'),
   el('ol',{class:'cq-question-list'},att.questions.map((x,n)=>el('li',{},el('a',{href:'#question-'+(n+1),onclick:e=>{e.preventDefault();document.getElementById('question-'+(n+1))?.scrollIntoView({block:'start'});}},
    icon(saved.has(x.question_id)?'todo':'quiz',16),'Question '+(n+1)),saved.has(x.question_id)?el('small',{},'saved'):null)))));
 return {main,aside,asideLabel:'Time left and questions'};
}
