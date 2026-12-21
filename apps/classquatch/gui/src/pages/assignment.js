// Assignment page: facts block, description, rubric and forms (submit, extension, attempts); the submission and grade in the sidebar.
import {el,link,icon,has,call as hostCall,transfer,download,textBlock} from '/src/shell.js';
import {S,T,enc,itemPath,ui} from '/src/state.js';
import {short,wall,zoned,num,plural,bytesOf,fileKind,fileKinds,zoneLabel,TYPE,REASON,GRADE} from '/src/format.js';
import {statusChip,factLine,prose,availability,dueFact,ownDue,readOnlyNote,concluded,sortItems,courseCrumb,field,showError,takeFlash,warn,good} from '/src/components.js';
import {messageOf,refusalText} from '/src/messages.js';

const TYPE_TEXT={file_upload:'a file upload',text_entry:'a text entry box',url:'a website URL'};
const EXT_STATUS={pending:'Pending',approved:'Approved',denied:'Denied',withdrawn:'Withdrawn'};
// Sizes as people read them: "38 KB", "1.2 MB".
const kb=n=>n>=1048576?(Math.round(n/104857.6)/10)+' MB':Math.max(1,Math.round(n/1024))+' KB';
// "One file, up to 256 KB" or "Up to 3 files, 256 KB each".
const fileRule=n=>n===1?'One file, up to 256 KB':'Up to '+n+' files, 256 KB each';
// What the page knows when a submission is refused, for the sentence messages.js writes.
const submitContext=a=>({what:'submission',title:a.title,opens:a.dates.available_from,closes:a.dates.available_until,maxFiles:a.max_files,
 accept:fileKinds(a.allowed_mime_types),kinds:a.submission_types.filter(t=>t!=='none').map(t=>TYPE_TEXT[t]).join(' or '),attempts:a.max_attempts});
const failNote=e=>el('p',{class:'notice',role:'alert','data-code':e.code||'request_failed'},messageOf(e));
// Why a submission cannot be made now, in the order the site checks it (closed, not open yet, attempts used), or null.
function submitBlock(a){
 if(a.availability==='locked')return 'closed';
 if(a.availability==='upcoming')return 'not_available_yet';
 if(a.max_attempts!=null&&a.attempts_used>=a.max_attempts)return 'no_attempts_left';
 return null;
}
// Why an extension cannot be asked for now (the course's rules, in the order the site checks them), or null.
function extensionBlock(a,rules,now){
 const mine=(S.aux.extensions||[]).filter(x=>x.course_id===a.course_id);
 if(mine.some(x=>x.item_id===a.id&&x.extension_status==='pending'))return 'request_pending';
 if(mine.filter(x=>x.extension_status!=='withdrawn').length>=rules.per_term_limit)return 'request_limit_reached';
 if(!a.dates.due_at)return 'invalid_dates';
 if(now>Date.parse(a.dates.due_at)-rules.min_hours_before_due*3600000)return 'request_too_late';
 return null;
}
export async function assignmentPage(p){
 const cid=S.records.find(i=>i.id===p.id)?.course_id||p.cid;
 const [r,course]=await Promise.all([hostCall(T+'assignments.get',{id:p.id}),hostCall(T+'courses.get',{id:cid}).then(x=>x.course,()=>null)]),a=r.assignment;S.version=r.version;
 const fl=takeFlash(),now=Date.parse(r.as_of);
 const slot=el('div',{class:'panel-slot'}),fileAlert=el('p',{role:'alert',class:'form-error','data-alert':'file'});
 const exts=(S.aux.extensions||[]).filter(x=>x.item_id===a.id).sort((x,y)=>Date.parse(y.requested_at)-Date.parse(x.requested_at));
 const past=concluded(a.course_id),l=a.latest,g=a.grade;
 const types=a.submission_types.filter(t=>t!=='none'),online=types.length>0;
 const actions=el('div',{class:'cq-title-actions'}),notes=[];
 // Submit work only while the assignment takes a submission; used-up attempts show the button disabled with the reason,
 // a closed or not-yet-open assignment says so instead of offering it.
 const block=submitBlock(a),blockText=block&&refusalText(block,submitContext(a));
 if(!past&&online&&has(T+'submissions.create')){
  if(!block)actions.append(el('button',{type:'button',class:'primary','data-action':'open-submit',onclick:()=>{slot.replaceChildren(submitPanel(a,ui));slot.scrollIntoView({block:'nearest'});}},a.latest?'Resubmit':'Submit work'));
  else if(block==='no_attempts_left')actions.append(el('button',{type:'button',class:'primary','data-action':'open-submit',disabled:true,'aria-describedby':'submit-blocked'},a.latest?'Resubmit':'Submit work'));
  if(block)notes.push(el('p',{class:'cq-lock',id:'submit-blocked','data-lock':block},icon(block==='no_attempts_left'?'todo':'clock',16),blockText));
 }
 const rules=course?.syllabus.extension_rules;
 if(!past&&rules&&a.extensions_accepted&&has(T+'extensions.create')){
  const eb=extensionBlock(a,rules,now);
  if(!eb)actions.append(el('button',{type:'button','data-action':'open-extension',onclick:()=>extensionPanel(a,ui,slot,course).catch(e=>slot.replaceChildren(failNote(e)))},'Request an extension'));
  // Why requests are closed is said only while the assignment is open; a closed one already says it closed.
  else if(eb!=='request_pending'&&a.availability==='open')notes.push(el('p',{class:'cq-lock','data-extension-closed':eb},icon('clock',16),
   refusalText(eb,{what:'request',title:a.title,code:course.code,due:a.dates.due_at,hours:rules.min_hours_before_due,perTerm:rules.per_term_limit})));
 }
 const siblings=S.records.filter(i=>i.course_id===a.course_id&&i.kind==='assignment').sort(sortItems),at=siblings.findIndex(i=>i.id===a.id);
 const prev=siblings[at-1],next=siblings[at+1];
 const main=el('article',{class:'cq-doc','data-item':a.id},
  fl&&fl.key===a.id?el('p',{class:'notice ok',role:'status'},fl.text):null,readOnlyNote(a.course_id),
  el('div',{class:'cq-title-row'},el('h1',{},a.title),actions),
  el('ul',{class:'cq-facts'},
   // Her own date carries a note under it, so Points then moves to its own line.
   ...(ownDue(a)?[factLine(['Due',dueFact(a),{'data-date':'due_at'}]),factLine(['Points',a.points!=null?String(a.points):'—'])]
    :[factLine(['Due',dueFact(a),{'data-date':'due_at'}],['Points',a.points!=null?String(a.points):'—'])]),
   factLine(['Submit as',online?types.map(t=>TYPE_TEXT[t]).join(' or '):'on paper or in class'],a.submission_types.includes('file_upload')?['Accepted files',fileKinds(a.allowed_mime_types)]:null),
   factLine(['Open',availability(a.dates),{'data-date':'available'}]),
   online?factLine(['Attempts',a.max_attempts==null?a.attempts_used+' used, no limit':a.attempts_used+' of '+a.max_attempts+' used']):null),
  el('div',{class:'cq-tags'},statusChip(a),a.availability==='locked'?el('span',{class:'cq-chip'},'Closed'):null),
  ...notes,
  a.description?prose(a.description):null,
  slot,
  el('p',{class:'cq-note'},a.late_policy.exempt?'This assignment is exempt from late deductions.':'Late work loses '+a.late_policy.percent_per_day+'% of the points per day, at most '+a.late_policy.cap_percent+'%.'+(a.submission_types.includes('file_upload')?' '+fileRule(a.max_files)+'.':'')),
  a.rubric?el('section',{class:'cq-rubric'},el('h2',{},a.rubric.title),el('table',{class:'cq-table'},el('thead',{},el('tr',{},el('th',{},'Criteria'),el('th',{},'Pts'))),
   el('tbody',{},a.rubric.criteria.map(c=>el('tr',{},el('td',{},c.description),el('td',{},String(c.points))))),
   el('tfoot',{},el('tr',{},el('td',{},'Total points'),el('td',{},String(a.rubric.criteria.reduce((s,c)=>s+c.points,0))))))):null,
  online&&!l?el('p',{class:'soon','data-submission':'none'},'No submission yet.'):null,
  !online?el('p',{class:'soon','data-submission':'offline'},'Nothing is handed in on the site for this one; it is done on paper or in class.'):null,
  exts.length?el('div',{},el('h2',{},'Extension requests'),el('ul',{class:'plain'},exts.map(x=>el('li',{'data-extension':x.extension_id,'data-status':x.extension_status},
   el('span',{class:'cq-chip'+(x.extension_status==='pending'?' warn':'')},EXT_STATUS[x.extension_status]),' '+REASON[x.reason]+' · new due date '+short(x.requested_due_at,'by')+' · asked '+short(x.requested_at),
   x.decision_note?el('small',{},x.decision_note):null,x.extension_status==='withdrawn'?el('small',{},'Withdrawn '+short(x.withdrawn_at)):null,
   x.extension_status==='pending'&&!past&&has(T+'extensions.withdraw')?[' · ',el('button',{type:'button',class:'link','data-action':'withdraw',onclick:()=>withdraw(ui,a,x,slot)},'Withdraw request')]:null)))):null,
  el('div',{class:'cq-pager'},prev?link(itemPath(prev),{class:'cq-button','data-action':'previous'},icon('back',14),'Previous'):el('span'),next?link(itemPath(next),{class:'cq-button','data-action':'next'},'Next',icon('chevron',14)):el('span')));
 // The submission and the grade sit in the sidebar once there is something to show.
 const graded=g&&['graded','excused','missing'].includes(g.grade_status);
 const aside=l||graded?el('div',{},
  l?el('section',{class:'cq-aside-box receipt','data-receipt':l.receipt_code,'data-aside':'submission'},el('h2',{},'Submission'),
   el('p',{class:'cq-submitted'},icon('todo',18),el('span',{},el('strong',{},'Submitted'),' '+short(l.submitted_at))),
   el('p',{},'Attempt '+l.attempt+' · ',l.late?el('span',{class:'cq-chip warn'},plural(l.days_late,'day')+' late'):el('span',{class:'cq-chip good'},'On time')),
   l.files.length?el('ul',{class:'cq-files'},l.files.map(f=>fileRow(ui,a.submission_id,l.attempt,f,fileAlert))):null,
   l.text_length!=null?el('p',{},'Text entry, '+l.text_length.toLocaleString('en-US')+' characters'):null,l.url?el('p',{class:'cq-url'},el('a',{href:l.url,rel:'noopener noreferrer',target:'_blank'},l.url)):null,
   fileAlert,
   el('details',{class:'cq-receipt-details'},el('summary',{'data-action':'receipt-details'},'Receipt'),
    el('p',{},'Receipt code ',el('strong',{},l.receipt_code)),l.files.map(f=>el('p',{class:'mono'},f.filename+' SHA-256 '+f.sha256))),
   a.submission_id&&has(T+'submissions.get')?el('p',{},el('button',{type:'button',class:'link','data-action':'show-attempts',onclick:()=>attemptsPanel(ui,a,slot).catch(e=>slot.replaceChildren(failNote(e)))},'All attempts and feedback')):null):null,
  graded?el('section',{class:'cq-aside-box','data-aside':'grade'},el('h2',{},'Grade'),el('p',{class:'cq-grade-line','data-grade':g.grade_status},
   g.raw_score!=null?el('strong',{},num(g.score)+' / '+num(g.points)):el('strong',{},GRADE[g.grade_status]),
   g.late_deduction?el('small',{},num(g.raw_score)+' less '+num(g.late_deduction)+' for lateness'):null)):null):null;
 return {crumbs:[courseCrumb(a.course_id),['Assignments','/courses/'+enc(a.course_id)+'/assignments'],[a.title]],selected:a.id,main,...(aside?{aside,asideLabel:'Your submission'}:{})};
}

function receiptText(r){
 return 'Submitted: attempt '+r.attempt+', '+(r.late?plural(r.days_late,'day')+' late':'on time')+(r.files.length?', '+r.files.map(f=>f.filename+' ('+kb(f.size)+')').join(', '):'')+'. Receipt '+r.receipt_code+'.';
}
function fileRow(ui,submissionId,attempt,f,alert){
 const get=f.stored&&submissionId&&ui.has(T+'submissions.file')?el('button',{type:'button',class:'link','data-action':'download-file','data-attempt':String(attempt),'data-file-id':f.file_id,'aria-label':'Download '+f.filename,onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
  const r=await ui.call(T+'submissions.file',{id:submissionId,attempt,file_id:f.file_id});download(r.file.filename,r.file.mime_type,bytesOf(r.file.base64));
 }catch(e){showError(alert,e,{what:'file'});}}},icon('download',14),'Download'):null;
 return el('li',{'data-file':f.file_id},el('span',{class:'cq-file-name'},f.filename),el('small',{},fileKind(f.mime_type)+', '+kb(f.size)+(f.stored?'':' · the file itself was not kept')),get);
}
async function attemptsPanel(ui,a,slot){
 slot.replaceChildren(el('p',{class:'soon'},'Loading your attempts…'));
 const r=await ui.call(T+'submissions.get',{id:a.submission_id}),s=r.submission,alert=el('p',{role:'alert',class:'form-error'});
 const content=x=>x.files.length?el('ul',{class:'cq-files'},x.files.map(f=>[fileRow(ui,s.submission_id,x.attempt,f,alert),el('li',{class:'mono'},'SHA-256 '+f.sha256)]))
  :x.text!=null?el('details',{class:'cq-text-entry'},el('summary',{},'Text entry, '+x.text.length.toLocaleString('en-US')+' characters'),textBlock(x.text))
  :x.text_length!=null?'Text entry, '+x.text_length.toLocaleString('en-US')+' characters':x.url?el('a',{href:x.url,rel:'noopener noreferrer',target:'_blank'},x.url):'—';
 slot.replaceChildren(el('section',{class:'panel','data-panel':'attempts','data-submission':s.submission_id},el('h3',{},plural(s.attempts.length,'attempt')+' for '+a.title),
  el('div',{class:'cq-scroll'},el('table',{class:'cq files'},el('thead',{},el('tr',{},['Attempt','Submitted','Lateness','Receipt','What was submitted'].map(h=>el('th',{},h)))),
   el('tbody',{},[...s.attempts].sort((x,y)=>x.attempt-y.attempt).map(x=>el('tr',{'data-attempt':String(x.attempt)},el('td',{},String(x.attempt)),el('td',{class:'cq-nowrap'},short(x.submitted_at)),
    el('td',{class:'cq-nowrap'},x.late?warn(plural(x.days_late,'day')+' late'):good('On time')),el('td',{class:'cq-nowrap'},x.receipt_code),el('td',{},content(x))))))),
  r.feedback.length?el('div',{},el('h4',{},'Feedback'),el('ul',{class:'plain'},r.feedback.map(f=>el('li',{},el('strong',{},f.author_name+(f.attempt?' · attempt '+f.attempt:'')),' · '+short(f.posted_at),textBlock(f.comment),
   f.ratings.length?el('small',{},f.ratings.map(x=>x.description+': '+num(x.points)+' / '+num(x.points_possible)).join(' · ')):null)))):null,
  alert,el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>slot.replaceChildren()},'Close'))));
}
function submitPanel(a,ui){
 const types=a.submission_types.filter(t=>t!=='none');
 let chosen=types[0];
 const files=el('input',{type:'file',class:'cq-file-input',id:'submit-files','data-field':'files',...(a.max_files>1?{multiple:true}:{}),...(a.allowed_mime_types.length?{accept:a.allowed_mime_types.join(',')}:{})});
 const names=el('span',{class:'cq-file-names','aria-live':'polite'},'No file chosen');
 files.addEventListener('change',()=>{names.textContent=files.files.length?[...files.files].map(f=>f.name+' ('+kb(f.size)+')').join(', '):'No file chosen';});
 const upload=el('div',{class:'field'},el('span',{},'Files'),el('small',{},(a.allowed_mime_types.length?fileKinds(a.allowed_mime_types)+' only. ':'')+fileRule(a.max_files)+'.'),
  el('div',{class:'cq-upload'},files,el('label',{for:'submit-files',class:'cq-button'},icon('download',16,'cq-upload-icon'),a.max_files>1?'Choose files':'Choose a file'),names));
 const text=el('textarea',{'data-field':'text',rows:6,maxlength:20000}),url=el('input',{type:'text','data-field':'url',placeholder:'https://'});
 const parts={file_upload:upload,text_entry:field('Text',text,'Up to 20,000 characters'),url:field('Website address',url)};
 const tabs=types.length>1?el('div',{class:'cq-type-tabs',role:'tablist','aria-label':'Submission type'},types.map(t=>el('button',{type:'button',role:'tab','data-type-tab':t,onclick:()=>{chosen=t;sync();}},TYPE[t]))):null;
 const sync=()=>{for(const [k,n] of Object.entries(parts))n.hidden=k!==chosen;if(tabs)for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.typeTab===chosen));};sync();
 const alert=el('p',{role:'alert',class:'form-error'});
 const send=el('button',{type:'button',class:'primary','data-action':'submit-work'},a.latest?'Resubmit':'Submit');
 send.onclick=async()=>{alert.textContent='';delete alert.dataset.code;try{
  const args={id:a.id,type:chosen};
  if(chosen==='file_upload'){if(!files.files.length)throw Error('Choose a file first.');args.files=await Promise.all([...files.files].map(transfer));}
  else if(chosen==='text_entry')args.text=text.value;else args.url=url.value;
  const r=await ui.perform(T+'submissions.create',args,{refreshAfter:false});
  S.flash={key:a.id,text:receiptText(r.receipt)};await ui.refresh(a.id);
 }catch(e){showError(alert,e,submitContext(a));}};
 return el('section',{class:'panel','data-panel':'submit'},el('h3',{},(a.latest?'Resubmit ':'Submit ')+a.title),
  tabs,el('p',{class:'soon'},'The latest attempt is the one graded. Lateness is measured against your due date'+(a.dates.due_at?', '+short(a.dates.due_at,'by'):'')+'.'),
  ...Object.values(parts),alert,el('div',{class:'form-actions'},el('button',{type:'button',onclick:e=>e.target.closest('.panel').remove()},'Cancel'),send));
}
async function extensionPanel(a,ui,slot,course){
 const r=course.syllabus.extension_rules;
 const reason=el('select',{'data-field':'reason'},r.allowed_reasons.map(x=>el('option',{value:x},REASON[x]+(r.documentation_required.includes(x)?' (document required)':''))));
 const due=el('input',{type:'datetime-local','data-field':'requested_due_at',...(a.dates.due_at?{value:wall(new Date(Date.parse(a.dates.due_at)+2*86400000).toISOString())}:{})});
 const message=el('textarea',{'data-field':'message',rows:3,maxlength:4000,required:true,'aria-required':'true'}),docs=el('input',{type:'file',multiple:true,'data-field':'documents'});
 const alert=el('p',{role:'alert',class:'form-error'}),send=el('button',{type:'button',class:'primary','data-action':'send-extension'},'Send request');
 send.onclick=async()=>{alert.textContent='';delete alert.dataset.code;try{
  if(!message.value.trim()){message.focus();throw Error('Write a message to your instructor.');}
  const args={id:a.id,reason:reason.value,requested_due_at:zoned(due.value),message:message.value};
  if(docs.files.length)args.documents=await Promise.all([...docs.files].map(transfer));
  const res=await ui.perform(T+'extensions.create',args,{refreshAfter:false});
  S.flash={key:a.id,text:'Your extension request for '+a.title+' was sent'+(res.extension_status==='pending'?'. Your instructor decides it, and you will get a notice.':' and is '+(EXT_STATUS[res.extension_status]||'recorded').toLowerCase()+'.')};await ui.refresh(a.id);
 }catch(e){showError(alert,e,{what:'request',title:a.title,code:course.code,due:a.dates.due_at,hours:r.min_hours_before_due,maxDays:r.max_extension_days,perTerm:r.per_term_limit,
  allowed:r.allowed_reasons.map(x=>REASON[x]),reason:REASON[reason.value]});}};
 slot.replaceChildren(el('section',{class:'panel','data-panel':'extension'},el('h3',{},'Request an extension for '+a.title),
  el('p',{class:'soon'},course.code+' rules: requests close '+r.min_hours_before_due+' hours before your due date'+(a.dates.due_at?' ('+short(a.dates.due_at,'by')+')':'')+'; at most '+plural(r.max_extension_days,'more day')+'; '+plural(r.per_term_limit,'request')+' per term'+(r.documentation_required.length?'; a document is required for '+r.documentation_required.map(x=>REASON[x].toLowerCase()).join(', ')+' requests':'')+'.'),
  field('Reason',reason),field('New due date',due,'In '+zoneLabel()+', like every time on this site'),field('Message to the instructor (required)',message),field('Documents',docs,'Up to 2 files: PDF, PNG, JPEG or text, 256 KB each'),
  alert,el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>slot.replaceChildren()},'Cancel'),send)));
}
async function withdraw(ui,a,x,slot){
 const alert=el('p',{role:'alert',class:'form-error'});slot.replaceChildren(alert);
 try{await ui.perform(T+'extensions.withdraw',{id:x.extension_id},{refreshAfter:false});S.flash={key:a.id,text:'Your extension request for '+a.title+' was withdrawn.'};await ui.refresh(a.id);}
 catch(e){showError(alert,e,{what:'withdraw'});}
}
