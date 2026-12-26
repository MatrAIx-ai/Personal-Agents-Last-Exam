// Each package runs independently on the public Web Host. Business data is read
// from the Agent connection only. No sample content or snapshot is sent here.
import {el as h} from '/shared/client.js';
const root = document.querySelector('#app');
const div = (cl,...kids) => h('div',{class:cl},...kids);
const text = (tag,content,cl='') => h(tag,{class:cl},content);
const small = s => text('small',s);
const link = (href,label,cl='') => h('a',{href,class:cl},label);
const btn = (label,onclick,cl='') => h('button',{type:'button',onclick,class:cl},label);
const input = (name,type='text',value='',more={}) => h('input',{name,type,value,required:true,...more});
const field = (label,control) => h('label',{},text('span',label),control);
function select(name,options,value,change) {
  const s=h('select',{name,required:true},options.map(([id,label])=>h('option',{value:id},label)));
  if(options.some(o=>o[0]===value)) s.value=value;
  if(change) s.onchange=()=>change(s.value);
  return s;
}
const title = s => s ? s[0].toUpperCase()+s.slice(1).replaceAll('_',' ') : '';
let csrf, data, route, notice, drawNumber=0, saving=false;
const retry = new Map();
const format = (iso,option) => new Intl.DateTimeFormat('en-US',{timeZone:data.zone,...option}).format(new Date(iso));
const day = iso => format(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const time = iso => format(iso,{hour:'numeric',minute:'2-digit'});
const stamp = iso => day(iso)+' · '+time(iso);
function address(page,params={}) {
  const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null && v!==''));
  return '#/'+page+(q.size?'?'+q:'');
}
function readRoute() {
  const [page,query]=location.hash.replace(/^#\/?/,'').split('?');
  return {page:page||pages[0][0],...Object.fromEntries(new URLSearchParams(query))};
}
async function request(url,body) {
  const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)}:{});
  const value=await res.json();
  if(!res.ok) throw Object.assign(Error(value.error),{code:'http'+res.status});
  return value;
}
async function call(name,args={}) {
  const res=await request('/api/call',{name:app+'.'+name,arguments:args});
  if(!['ok','committed'].includes(res.status)) throw Object.assign(Error(res.message||res.status),{code:res.status});
  return res;
}
async function load(r) {
  // Never assemble a screen out of multiple revisions.
  for(let attempt=0;attempt<3;attempt++) {
    const pref=await call('preferences.get'), seen=JSON.stringify(pref.version);
    let mixed=false;
    async function read(op,args) {
      const res=await call(op,args);
      if(JSON.stringify(res.version)!==seen) mixed=true;
      return res;
    }
    const view=await readPage(r,read,pref);
    if(!mixed) return {...view,version:pref.version,zone:pref.time_zone,now:pref.as_of};
  }
  throw Error('This workspace is changing. Try refreshing in a moment.');
}
function explain(e) {
  if(!e.code && (e instanceof TypeError || e instanceof SyntaxError))
    return 'Connection interrupted. Retry without changing the form to avoid repeating this action.';
  return ({stale_version:'This page has changed. Refresh to see the latest version before trying again.',
    http403:'You do not have permission to do that.', invalid_arguments:'Check the fields and make sure the change is different.',
    not_found:'That item is unavailable. Refresh the page to see the current list.',...errors})[e.code] || 'Could not complete the request. Check your entries and retry.';
}
function message(node,s,kind='error') {
  node.textContent=s; node.className=kind; node.hidden=false; node.scrollIntoView({block:'nearest'});
}
function commit(op,args,success,redirect) {
  const version=data.version;
  return async function(status) {
    if(saving) return;
    saving=true;
    try {
      const values=typeof args==='function'?args():args;
      const payload={...values,expected_version:version};
      const key=op+JSON.stringify(payload);
      if(!retry.has(key)) retry.set(key,'page-'+crypto.randomUUID());
      const value=await call(op,{...payload,request_id:retry.get(key)});
      retry.delete(key);
      notice=typeof success==='function'?success(value):success;
      const dest=typeof redirect==='function'?redirect(value):redirect;
      if(dest && dest!==location.hash) location.hash=dest;
      else await render();
    } catch(e) {message(status,e.userMessage||explain(e));}
    finally {saving=false;}
  };
}
function form(label,save,...fields) {
  const error=h('p',{role:'alert',hidden:true}), submit=h('button',{type:'submit',class:'primary'},label);
  return h('form',{onsubmit:async e=>{
    e.preventDefault();
    // `required` lets spaces through. Do not save an entry that looks empty.
    const blank=[...e.currentTarget.elements].find(x=>x.required&&x.matches('textarea,input[type=text]')&&!x.value.trim());
    if(blank) {message(error,'Enter some text first.');blank.focus();return;}
    submit.disabled=true; error.hidden=true;
    try {await save(error);} finally {submit.disabled=false;}
  }},fields.flat(),error,submit);
}
function action(label,save,question,cl='') {
  const error=h('span',{role:'alert',hidden:true});
  return div('action',btn(label,()=>{if(!question||confirm(question)) save(error);},cl),error);
}
function invalid(s) {throw Object.assign(Error(s),{userMessage:s});}
function frame(content) {
  return [h('header',{},link(address(pages[0][0]),[h('img',{src:'/favicon.svg',alt:'',width:32,height:32}),brand],'brand'),
    div('stamp',stamp(data.now),small(data.zone.replaceAll('_',' '))),btn('Refresh',()=>render(),'refresh')),
    h('nav',{'aria-label':'Workspace'},pages.map(([page,label])=>h('a',{href:pageURL(page),'aria-current':page===route.page?'page':false},label))),
    h('main',{'data-page':route.page},notice?h('p',{role:'status',class:'success'},notice):null,content)];
}
async function render() {
  const id=++drawNumber, r=readRoute();
  root.setAttribute('aria-busy','true');
  try {
    if(!csrf) {
      const token=new URLSearchParams(location.hash.slice(1)).get('access');
      ({csrf}=await request('/session',token?{token}:null));
      if(token) {history.replaceState(null,'',location.pathname+address(pages[0][0]));r.page=pages[0][0];}
    }
    const next=await load(r);
    if(id!==drawNumber) return;
    route=r;data=next;
    const page=pages.find(([key])=>key===r.page);
    document.title=(page?.[1]||'Page not found')+' · '+brand;
    root.replaceChildren(...frame(page?page[2]():[text('h1','Page not found'),link(address(pages[0][0]),'Return home')]));
    notice=null;
  } catch(e) {
    if(id!==drawNumber) return;
    root.replaceChildren(h('main',{},text('h1',brand),h('p',{role:'alert'},!csrf?'Open the access link from the local Web Host.':explain(e)),
      btn('Retry',()=>render()),link(address(pages[0][0]),'Return home')));
    if(!e.code) console.error(e.message);
  } finally {
    if(id===drawNumber) {root.dataset.route=location.hash; root.setAttribute('aria-busy','false');}
  }
}

const brand='Second Draft',app='second-draft';
const pages=[['assignments','Assignments',assignments],['document','Document',documentPage],['versions','Versions',versionsPage],
  ['checklist','Checklist',checklist],['messages','Messages',messages],['submit','Submission',submission]];
const errors={invalid_quote:'Choose words that occur exactly once in this paragraph.',
  invalid_state:'This status cannot be changed. Refresh to see the latest comments.',
  unknown_reference:'A reference no longer belongs to this assignment. Refresh and check its sources.',
  invalid_bundle:'This exact entry is already saved, so nothing was added.'};
const names={plan:'Planning',reply:'Comment replies',ask_instructor:'Questions for the instructor',suggest_language:'Language suggestions',
  suggest_content:'Content suggestions',edit:'Direct editing',submit:'Submitting work',student:'Student',agent:'Assistant',
  suggestion:'Accepted suggestion',peer:'Classmate',writing_centre:'Writing centre',instructor:'Instructor',resolved:'Resolved by commenter'};
const words=s=>names[s]||title(s);
const area=(name,placeholder,value='',rows=3)=>h('textarea',{name,placeholder,rows,required:true,maxlength:5000},value);
function pageURL(page,params={}) {return address(page,{assignment:data.selected?.id,...params});}
async function readPage(r,read,pref) {
  const [as,ps]=await Promise.all([read('assignments.list'),read('policies.get')]);
  const selected=as.assignments.find(a=>a.id===r.assignment)||as.assignments.find(a=>a.status==='open')||as.assignments[0];
  const base={all:as.assignments,courses:ps.courses,rules:pref.assistant_rules,selected};
  if(!selected||r.page==='assignments') return base;
  const id={assignment_id:selected.id};
  const course=ps.courses.find(c=>c.course_id===selected.course_id);
  const [list,comments,checks,msgs]=await Promise.all([read('drafts.list',id),read('comments.list',id),
    read('checklist.get',id),read('messages.list',{course_id:selected.course_id})]);
  const versions=list.versions;
  const to=versions.find(v=>v.id===r.version)||versions.at(-1);
  const from=versions.find(v=>v.id===r.from)||versions.at(-2);
  const {draft,suggestions}=await read('drafts.get',{...id,version_id:to?.id});
  const diff=r.page==='versions'&&from&&to?await read('drafts.diff',{...id,from_version_id:from.id,to_version_id:to.id}):null;
  return {...base,course,versions,from,to,draft,suggestions,diff,comments:comments.comments,list:checks.checklist,thread:msgs.messages};
}
function policy(c) {
  const history=c.history.at(-1);
  return div('policy',text('strong',c.title+' · '+c.instructor_name),
    small('Course allows '+(c.allowed.map(words).join(', ')||'no assistance')+' · Updated '+day(history.at)),
    text('p',data.rules.note,'rule'));
}
function assignments() {
  return [text('h1','Your assignments'),...data.courses.map(c=>div('box',policy(c),data.all.filter(a=>a.course_id===c.course_id).map(a=>
    div('entry row',div('grow',link(address('document',{assignment:a.id}),a.title,'essay'),small('Due '+stamp(a.due_at))),
      text('span',title(a.status),'status '+a.status),link(address('document',{assignment:a.id}),'Open draft','outline')))))];
}
function top(name) {
  const a=data.selected;
  return div('dochead',div('row',text('h1',name),select('assignment',data.all.map(x=>[x.id,x.title]),a.id,id=>{location.hash=address(route.page,{assignment:id});})),
    small('Due '+stamp(a.due_at)+' · '+title(a.status)),policy(data.course));
}
const authorName=v=>words(v.saved_by);
const versionText=v=>'Version '+v.number+' · '+authorName(v)+' · '+stamp(v.saved_at);
const ver=id=>data.versions.find(v=>v.id===id)?.number||'—';
function versionsSelect(name,value,change) {
  return select(name,[...data.versions].reverse().map(v=>[v.id,versionText(v)]),value,change);
}
function commentCard(c) {
  const reply=area('reply','Write a reply…','',2);
  const next=c.status==='open'?'addressed':'open';
  const criterion=data.selected.criteria.find(k=>k.id===c.criterion_id)?.title;
  return h('article',{class:'comment','data-state':c.status},
    div('row',text('strong',words(c.from)),text('span',words(c.status),'status '+c.status)),
    small('Version '+ver(c.version_id)+(criterion?' · '+criterion:'')+' · '+day(c.posted_at)),
    h('blockquote',{},c.quote),text('p',c.text),
    c.replies.map(r=>div('reply',small(words(r.author)+' · '+stamp(r.at)),r.text)),
    div('actions',h('details',{},h('summary',{},'Reply'),form('Send reply',commit('comments.reply',()=>({comment_id:c.id,text:reply.value}),'Reply sent.'),reply)),
      c.status==='resolved'?small('Only the commenter can reopen this.'):action(next==='open'?'Reopen':'Mark addressed',
        commit('comments.set_status',{comment_id:c.id,status:next},'Comment '+(next==='open'?'reopened.':'marked addressed.')))));
}
// Split the text at the boundaries of all anchors. This handles overlapping quotes
// without parsing markup, and keeps the sentence's authorship on every span.
function passage(p,comments) {
  const ranges=[];
  for(const c of comments) {
    const pos=p.text.indexOf(c.quote);
    if(pos>=0) ranges.push([pos,pos+c.quote.length]);
  }
  let offset=0;
  const body=h('p',{class:'passage'});
  for(const sentence of p.sentences) {
    const i=p.text.indexOf(sentence.text,offset), end=i+sentence.text.length;
    if(i>offset) body.append(p.text.slice(offset,i));
    const points=[i,...new Set(ranges.flat().filter(n=>n>i&&n<end)),end].sort((a,b)=>a-b);
    const span=h('span',{class:sentence.author,title:words(sentence.author)});
    for(let j=1;j<points.length;j++) {
      const start=points[j-1],part=p.text.slice(start,points[j]);
      span.append(ranges.some(([a,b])=>a<=start&&start<b)?text('mark',part):part);
    }
    body.append(span);offset=end;
  }
  return body;
}
function toolsFor(p,body) {
  const quote=input('quote','text','',{maxlength:500,placeholder:'Select a passage or enter exact words'});
  const replacement=area('replacement','Leave empty to suggest deleting these words','',2), edited=area('paragraph','Edit paragraph',p.text,6);
  replacement.required=false; // An empty replacement deletes the quoted words.
  const ref={assignment_id:data.selected.id,paragraph_id:p.id};
  const suggest=h('details',{},h('summary',{},'Suggest a change'),form('Send suggestion',
    commit('suggestions.create',()=>({...ref,quote:quote.value,replacement:replacement.value}),'Suggestion sent for review.'),
    field('Original words',quote),field('Replacement',replacement)));
  const selected=()=>{
    const range=window.getSelection();
    if(range?.toString().trim()&&body.contains(range.anchorNode)&&body.contains(range.focusNode)) {
      quote.value=range.toString().trim();suggest.open=true;
    }
  };
  body.onmouseup=selected; body.onkeyup=selected;
  return div('editors',suggest,h('details',{},h('summary',{},'Edit directly'),small('This creates a new version. Check the student’s instructions and course rules above.'),
    form('Save new version',commit('drafts.edit',()=>({...ref,text:edited.value}),'New version saved.',pageURL('document')),field('Paragraph',edited))));
}
function documentPage() {
  if(!data.selected) return assignments();
  const a=data.selected,d=data.draft;
  if(!d) return [top('Document'),text('p','This assignment has no saved draft yet.')];
  const filter=route.status||'all',matching=data.comments.filter(c=>filter==='all'||c.status===filter);
  const extras=matching.filter(c=>!d.paragraphs.some(p=>p.id===c.paragraph_id));
  return [top('Document'),div('toolbar',field('Reading',versionsSelect('version',d.id,id=>{location.hash=pageURL('document',{version:id,status:filter});})),
    field('Comments',select('status',['all','open','addressed','resolved'].map(k=>[k,words(k)]),filter,status=>{location.hash=pageURL('document',{version:d.id,status});}))),
    div('legend','Highlighted text has feedback. ',text('span','Assistant edit','agent'),' · ',text('span','Accepted suggestion','suggestion')),
    div('spread',div('paper mast',text('h2',a.title),text('p',a.prompt,'muted')),div('margin mast',text('h2','Comments ('+matching.length+')'),!matching.length?small('No matching comments.'):null)),
    ...d.paragraphs.map((p,i)=>{
      const comments=matching.filter(c=>c.paragraph_id===p.id),body=passage(p,comments);
      return div('spread',h('section',{class:'paper'},small('Paragraph '+(i+1)),body,
        d.id===a.latest_version_id?toolsFor(p,body):small('Earlier version · open the latest version to edit.'),
        data.suggestions.filter(s=>s.paragraph_id===p.id).map(s=>div('suggestion-card',
          small(words(s.status)+' · '+words(s.kind)+' · Version '+ver(s.version_id)),h('del',{},s.quote),s.replacement?[' → ',h('ins',{},s.replacement)]:' · Delete these words'))),
        div('margin',comments.map(commentCard)));
    }),extras.length?div('box',text('h2','Comments on removed paragraphs'),extras.map(commentCard)):null];
}
function versionsPage() {
  if(!data.selected) return assignments();
  const {versions,from,to,draft,diff}=data;
  return [top('Version history'),div('columns',h('aside',{class:'box'},text('h2','Saved versions'),[...versions].reverse().map(v=>
    link(pageURL('versions',{version:v.id,from:from?.id}),versionText(v),'version'+(to===v?' selected':'')))),
    h('section',{class:'box'},draft?[text('h2','Version '+to.number),
      small(Object.entries(draft.authorship).map(([key,n])=>words(key)+' '+n+'%').join(' · ')),
      link(pageURL('document',{version:to.id}),'Read this version →'),
      diff?[field('Compare against',versionsSelect('from',from.id,id=>{location.hash=pageURL('versions',{from:id,version:to.id});})),
        ...diff.paragraphs.map((p,i)=>div('entry',small('Paragraph '+(i+1)+' · '+title(p.change)),
          p.change!=='unchanged'&&p.from_text?h('del',{},p.from_text):null,p.to_text?text('p',p.to_text,p.change==='unchanged'?'':'changed'):null))]:
        div('entry','Only one version so far.',...draft.paragraphs.map(p=>passage(p,[])))].flat():small('No saved versions.')))];
}
function references(label,items,selected) {
  return h('details',{},h('summary',{},label),items.map(([id,desc])=>h('label',{class:'tick'},
    h('input',{type:'checkbox',value:id,checked:selected.includes(id)}),desc)));
}
function checklist() {
  if(!data.selected) return assignments();
  const list=div('items');
  const buttons=()=>[...list.children].forEach((row,i,all)=>row.buttons(i===0,all.length===1));
  const allow=(button,ok,reason)=>{button.disabled=!ok;button.title=ok?'':reason;};
  function add(item={}) {
    const fieldText=area('item','What should the student revise?',item.text||'',2);
    const done=h('input',{type:'checkbox',name:'done',checked:item.done});
    const criteria=references('Rubric criteria',data.selected.criteria.map(k=>[k.id,k.title]),item.criterion_ids||[]);
    const comments=references('Linked comments',data.comments.map(c=>[c.id,words(c.from)+' · '+c.text]),item.comment_ids||[]);
    const up=btn('Move up',()=>{list.insertBefore(row,row.previousElementSibling);buttons();});
    const remove=btn('Remove',()=>{row.remove();if(!list.children.length) add();buttons();});
    const row=div('entry',fieldText,h('label',{class:'tick'},done,'Done'),criteria,comments,div('actions',up,remove));
    const chosen=box=>[...box.querySelectorAll('input:checked')].map(i=>i.value);
    row.buttons=(first,only)=>{
      allow(up,!first,'This is already the first item.');
      allow(remove,!only||fieldText.value||row.querySelector('input:checked'),'There is nothing to remove yet.');
    };
    row.oninput=buttons;
    row.readItem=()=>({text:fieldText.value,done:done.checked,comment_ids:chosen(comments),criterion_ids:chosen(criteria)});
    list.append(row);buttons();
  }
  (data.list?.items?.length?data.list.items:[{}]).forEach(add);
  return [top('Revision checklist'),div('narrow box',!data.list?small('No saved checklist yet. Start with the most important revision.'):null,
    form('Save checklist',commit('checklist.save',()=>({assignment_id:data.selected.id,items:[...list.children].map(r=>r.readItem())}),'Checklist saved.'),
      list,btn('Add item',()=>add(),'add')))];
}
function messages() {
  if(!data.selected) return assignments();
  const body=area('message','Write to '+data.course.instructor_name);
  const parent=select('replyTo',[['','New message'],...data.thread.map(m=>[m.id,words(m.author)+' · '+m.text.slice(0,58)])],'');
  parent.required=false; // A new thread has no parent message.
  return [top('Course messages'),div('narrow box',text('h2',data.course.title),!data.thread.length?small('No messages yet.'):null,
    data.thread.map(m=>div('entry',small(words(m.author)+' · '+stamp(m.at)),m.text)),
    form('Send message',commit('messages.send',()=>({course_id:data.course.course_id,text:body.value,...(parent.value?{in_reply_to:parent.value}:{})}),'Message sent.'),
      field('Thread',parent),field('Message',body)))];
}
function submission() {
  if(!data.selected) return assignments();
  const a=data.selected,version=versionsSelect('version',data.to?.id);
  return [top('Submission'),div('narrow box',text('h2',a.title),text('p',data.rules.note),
    a.submissions.map(s=>div('entry','Submitted version '+ver(s.version_id)+' · '+stamp(s.at))),
    data.to?form('Submit version',async status=>{
      const id=version.value;
      if(confirm('Submit version '+ver(id)+' of “'+a.title+'” on the student’s behalf?')) {
        await commit('submissions.submit',{assignment_id:a.id,version_id:id},'Submitted version '+ver(id)+'.')(status);
      }
    },field('Version to submit',version)):small('No draft to submit.'))];
}
window.addEventListener('hashchange',render);
render();
