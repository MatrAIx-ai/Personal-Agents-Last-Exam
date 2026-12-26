import {el} from '/shared/client.js';

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  :root {color:#1e312c;background:#eef2ed;--accent:#285b4a;--muted:#51655e;--soft:#e2eee6}
  body {margin:0;font-family:system-ui,sans-serif}
  #app {max-width:1340px;margin:auto;min-height:100vh}
  .desk-header {display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 32px;background:#163a32;color:white}
  .desk-header h1 {font-size:24px;margin:0;letter-spacing:-.025em}
  .desk-header p {color:#d8e9df;margin:4px 0 0}
  .desk-header button {color:#163a32;background:#f6fbf7}
  .desk-grid {display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px;padding:0 28px 36px}
  .desk-papers {padding:12px 0}
  .desk-papers h2 {font-size:14px;color:#3a5650;margin:3px 0 12px}
  .desk-papers button {width:100%;text-align:left;display:block;margin-bottom:8px;padding:12px;color:#1e312c}
  .desk-papers button[aria-current=page] {background:#dcebe0;border-color:#86a996;font-weight:650}
  .desk-papers small {display:block;color:#465e55;margin-top:4px}
  .desk-hero {border-bottom:1px solid #cad8cf;padding:4px 0 18px}
  .desk-hero h2 {font-size:clamp(24px,4vw,36px);margin:0 0 7px;letter-spacing:-.035em;line-height:1.14}
  .desk-columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px;align-items:start}
  .desk-panel {background:#fbfdfb;border:1px solid #cbd8d0;border-radius:14px;padding:17px;min-width:0}
  .desk-panel h3 {font-size:17px;margin:0 0 12px}
  .desk-panel h4 {font-size:15px;margin:10px 0 7px}
  .desk-panel p,.desk-hero p {margin:6px 0}
  .desk-panel ul,.desk-panel ol {padding-inline-start:22px;margin:7px 0}
  .desk-panel li {margin:7px 0}
  .desk-panel details {margin:7px 0}
  .desk-item {border-top:1px solid #dce5df;padding:12px 0}
  .desk-item:last-child {padding-bottom:0}
  .desk-quiet {font-size:13px;color:#486057}
  .desk-badge {display:inline-block;padding:3px 9px;border-radius:20px;color:#214938;background:#dfede3;font-size:12px;font-weight:650}
  .desk-actions {display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px}
  .desk-digest {display:block;overflow-wrap:anywhere;font-size:12px;color:#36594b}
  .desk-actions .primary, dialog .primary {background:#285b4a;color:white}
  .desk-actions button {min-height:36px}
  .desk-status {min-height:34px;margin:0;padding:8px 28px;color:#295647}
  .desk-status[data-error=true],dialog [role=alert] {color:#8c2b22}
  dialog {max-width:min(600px,calc(100vw - 26px));max-height:calc(100dvh - 28px);overflow:auto}
  dialog h2 {margin-top:0}
  dialog label {display:block;margin:10px 0}
  dialog fieldset {border:1px solid #cbd8d0;border-radius:8px;margin:11px 0;padding:7px 11px}
  dialog select {display:block;width:100%;margin-top:4px;padding:7px}
  dialog input[type=checkbox] {margin-right:8px}
  dialog button {min-height:40px}
  @media (max-width:760px) {.desk-grid {grid-template-columns:1fr;gap:8px;padding:0 14px 24px}
    .desk-header {padding:15px 14px}.desk-status {padding-inline:14px}.desk-papers {padding:2px 0}
    .desk-papers nav {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    .desk-papers button {margin:0}.desk-columns {grid-template-columns:1fr}.desk-panel {padding:14px}}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

const labels = {
  received:'Received', withdrawn:'Withdrawn', registered:'Registered', cancelled:'Cancelled',
  submitted:'Submitted', replaced:'Replaced', pending:'Pending', approved:'Approved',
  changes_requested:'Changes requested', answered:'Answered', claims:'Scientific claims',
  'author-order':'Author order', 'external-release':'External release', purpose:'Purpose'
};
const errors = {
  stale_version:'The workspace changed. Close this dialog and refresh before trying again.',
  stale_preview:'The submission changed. Review a new preview before confirming.',
  no_abstract:'Register an abstract for this paper and venue first.',
  deadline_closed:'The venue deadline has passed.',
  empty_material:'Keep at least one section in the public artifact.'
};
const date = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Chicago'});
const when = timestamp => date.format(new Date(timestamp)) + ' CT';
const name = status => labels[status] || status;
const quiet = text => el('p',{class:'desk-quiet'},text);
const badge = text => el('span',{class:'desk-badge'},name(text));
const code = value => el('code',{class:'desk-digest'},value);
const section = (title,...children) => el('section',{class:'desk-panel'},el('h3',{},title),...children);
const actions = (...children) => el('div',{class:'desk-actions'},...children);
const button = (label,callback,primary=false) => el('button',{type:'button',class:primary?'primary':null,onclick:callback},label);

const app = document.querySelector('#app');
const notice = el('p',{class:'desk-status',role:'status','aria-live':'polite'},'Opening workspace…');
const nav = el('nav',{'aria-label':'Papers'});
const main = el('main',{'aria-label':'Paper workspace'});
const dialog = el('dialog',{'aria-labelledby':'action-title'});
const account = el('p');
const revisions = new Map();
let csrf, state, selected, busy = false;

app.append(el('header',{class:'desk-header'},el('div',{},el('h1',{},'SubmissionDesk'),account),
  button('Refresh',()=>run(refresh))),notice,
  el('div',{class:'desk-grid'},el('aside',{class:'desk-papers'},el('h2',{},'Papers'),nav),main),dialog);

async function request(url,body) {
  const response = await fetch(url,body===undefined?{}:{method:'POST',headers:{
    'Content-Type':'application/json','X-Pale-CSRF':csrf||''
  },body:JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'The workspace request failed.');
  return result;
}
async function call(operation,args={}) {
  const result = await request('/api/call',{name:'submissiondesk.'+operation,arguments:args});
  if (!['ok','committed'].includes(result.status))
    throw Object.assign(Error(errors[result.status]||result.message||'This action is unavailable.'),{domain:true});
  return result;
}
const sameVersion = (first,second) => first.epoch===second.epoch && first.revision===second.revision;
async function refresh() {
  const collections = {workspace:'workspace.get',papers:'papers.list',venues:'venues.list',
    materials:'materials.list',bundles:'bundles.list',abstracts:'abstracts.list',
    requests:'requests.list',submissions:'submissions.list'};
  for (let attempt=0;attempt<3;attempt++) {
    const responses = await Promise.all(Object.entries(collections).map(async ([key,tool])=>[key,await call(tool)]));
    const version = responses[0][1].version;
    if (responses.some(([,response])=>!sameVersion(version,response.version))) continue;
    state = {version,...Object.fromEntries(responses.map(([key,result])=>[
      key,key==='submissions'||key==='workspace'?result.value:result.value.items
    ]))};
    const preferred = selected || sessionStorage.getItem('submissiondesk-paper');
    selected = state.papers.some(paper=>paper.id===preferred)?preferred:state.papers[0]?.id;
    render();
    return;
  }
  throw Error('The workspace is changing. Refresh to see a consistent view.');
}
function notify(text,isError=false) {
  notice.textContent=text;
  notice.dataset.error=String(isError);
}
async function run(action) {
  if (busy) return;
  busy=true;
  main.setAttribute('aria-busy','true');
  main.inert=true;
  notify('');
  if(dialog.open) dialog.querySelector('[role=alert]').textContent='';
  try {await action();}
  catch (error) {
    notify(error.message,true);
    if(dialog.open) dialog.querySelector('[role=alert]').textContent=error.message;
  } finally {
    busy=false;
    main.setAttribute('aria-busy','false');
    main.inert=false;
  }
}
async function write(operation,args,version,message) {
  const key=JSON.stringify([operation,args,version]);
  const requestId=revisions.get(key)??crypto.randomUUID();
  revisions.set(key,requestId);
  try {await call(operation,{...args,expected_version:version,request_id:requestId});}
  catch(error) {if(error.domain)revisions.delete(key);throw error;}
  revisions.delete(key);
  if(dialog.open) dialog.close();
  try {await refresh();notify(message);}
  catch {notify(message+' Refresh to see the latest status.');}
}
function form(title,fields,confirm,submit) {
  const error=el('p',{role:'alert'});
  const form=el('form',{onsubmit:event=>{event.preventDefault();run(submit);}},
    el('h2',{id:'action-title'},title),fields,error,
    actions(button('Back',()=>dialog.close()),el('button',{type:'submit',class:'primary'},confirm)));
  dialog.replaceChildren(form);
  if(!dialog.open)dialog.showModal();
}
function choice(title,entries,value='',optional=false) {
  const select=el('select',{'aria-label':title,required:!optional},el('option',{value:''},optional?'None':'Choose…'),
    entries.map(([id,label])=>el('option',{value:id},label)));
  select.value=value;
  return {select,field:el('label',{},title,select)};
}
function choices(title,entries) {
  const items=entries.map(([id,label])=>{
    const input=el('input',{type:'checkbox',value:id});
    return {input,field:el('label',{},input,label)};
  });
  return {field:el('fieldset',{},el('legend',{},title),items.map(item=>item.field)),
    values:()=>items.filter(item=>item.input.checked).map(item=>item.input.value)};
}
const person = id => state.workspace.people.find(item=>item.person_id===id)?.name??id;
const venueName = id => state.venues.find(venue=>venue.id===id)?.label??id;
const versioned = (title,body,confirm,operation,args,message)=>{
  const version=state.version;
  form(title,body,confirm,()=>write(operation,args,version,message));
};

function derive(material) {
  const version=state.version;
  const omit=choices('Sections to omit',material.sections.map(item=>[item.id,item.id]));
  form('Derive a public artifact',[quiet('The source remains intact. The new artifact keeps only the sections you retain.'),omit.field],
    'Create artifact',()=>write('artifact.derive',{source_id:material.id,omit_section_ids:omit.values()},version,'Public artifact created.'));
}
function createBundle(paper,materials) {
  const version=state.version;
  const picked=choices('Materials',materials.map(item=>[item.id,item.id]));
  const people=state.workspace.people.map(item=>[item.person_id,item.name]);
  const authorSlots=people.map((_,i)=>choice('Author '+(i+1),people,paper.author_person_ids[i]??'',i>0));
  form('Create an immutable bundle',[picked.field,el('fieldset',{},el('legend',{},'Authors in publication order'),authorSlots.map(item=>item.field))],
    'Create bundle',async()=>{
      const material_ids=picked.values();
      const author_person_ids=authorSlots.map(item=>item.select.value).filter(Boolean);
      if(!material_ids.length) throw Error('Select at least one material.');
      if(new Set(author_person_ids).size!==author_person_ids.length) throw Error('Each author can appear only once.');
      await write('bundle.create',{paper_id:paper.id,material_ids,author_person_ids},version,'Immutable bundle created.');
    });
}
function requestReview(bundle) {
  const version=state.version;
  const recipient=choice('Participant',state.workspace.people.map(item=>[item.person_id,item.name]));
  const scope=choice('Review scope',['claims','author-order','external-release'].map(key=>[key,name(key)]));
  form('Request a scoped review',[quiet('This request applies only to '+bundle.id+'.'),code(bundle.content_digest),recipient.field,scope.field],
    'Request review',()=>write('approval.request',{recipient_person_id:recipient.select.value,scope:scope.select.value,bundle_id:bundle.id},version,'Review request recorded.'));
}
function register(paper) {
  const version=state.version;
  const venue=choice('Venue',state.venues.map(item=>[item.id,item.label]));
  form('Register an abstract',[quiet(paper.title),venue.field],'Register abstract',()=>write('abstract.register',
    {paper_id:paper.id,venue_id:venue.select.value},version,'Abstract registered.'));
}
function prepareSubmission(bundle) {
  const venue=choice('Venue',state.venues.map(item=>[item.id,item.label]));
  form('Choose a submission venue',[quiet(bundle.id),venue.field],'Preview submission',async()=>{
    const venue_id=venue.select.value;
    const bundle_id=bundle.id;
    const result=await call('submission.preview',{bundle_id,venue_id});
    const preview=result.value.preview;
    const replace=Boolean(preview.active_receipt_id);
    form(replace?'Confirm replacement':'Confirm submission',[
      quiet(venueName(venue_id)+' · '+bundle_id),code(bundle.content_digest),
      quiet('Authors: '+bundle.author_person_ids.map(person).join(', ')),
      quiet('Materials: '+bundle.material_ids.join(', ')),
      quiet('Participant reviews apply to their exact bundle. A portal receipt only confirms receipt.')
    ],replace?'Replace submission':'Submit bundle',()=>write('submission.commit',
      {bundle_id,venue_id,preview},result.version,replace?'Replacement received.':'Submission received.'));
  });
}

function render() {
  const {papers,workspace,submissions}=state;
  account.textContent=person(workspace.owner_person_id)+' · Research workspace';
  nav.replaceChildren(...papers.map(paper=>el('button',{type:'button','aria-current':paper.id===selected?'page':false,onclick:()=>{
    if(busy)return;
    selected=paper.id;sessionStorage.setItem('submissiondesk-paper',selected);notify('');render();
  }},paper.title,el('small',{},submissions.items.some(item=>item.paper_id===paper.id&&item.status==='received')?
    'Active submission':'No active submission'))));
  const paper=papers.find(item=>item.id===selected);
  if(!paper){main.replaceChildren(section('No papers',quiet('This workspace has no papers.')));return;}
  const materials=state.materials.filter(item=>item.paper_id===paper.id);
  const bundles=state.bundles.filter(item=>item.paper_id===paper.id);
  const receipts=submissions.items.filter(item=>item.paper_id===paper.id);
  main.replaceChildren(el('header',{class:'desk-hero'},el('h2',{},paper.title),
    quiet(paper.author_person_ids.map(person).join(' · ')),
    actions(button('Register abstract',()=>register(paper),true),button('Create bundle',()=>createBundle(paper,materials)))),
    el('div',{class:'desk-columns'},submissionPanel(paper,receipts),bundlePanel(bundles),
      materialPanel(materials),venuePanel(paper)));
}
function submissionPanel(paper,items) {
  return section('Submissions and receipts',
    !items.some(item=>item.status==='received')?quiet('No active submission.'):null,
    items.map(item=>{
      const history=state.submissions.receipts.filter(receipt=>receipt.submission_id===item.id);
      const active=history.find(receipt=>receipt.id===item.active_receipt_id);
      return el('article',{class:'desk-item'},el('h4',{},venueName(item.venue_id)),badge(item.status),
        active?el('p',{},'Active bundle: '+active.bundle_id):null,
        el('ol',{'aria-label':'Receipt history'},history.map(receipt=>el('li',{},
          el('strong',{},name(receipt.kind)+' · '+receipt.bundle_id),quiet(receipt.id+' · '+when(receipt.at)),
          el('details',{},el('summary',{},'Exact receipt contents'),code(receipt.snapshot.content_digest),
            quiet(receipt.snapshot.author_person_ids.map(person).join(', ')),
            receipt.snapshot.materials.map(material=>quiet(material.id+' · '+material.sections.map(part=>part.id).join(', '))),
            receipt.previous_receipt_id?quiet('Previous receipt: '+receipt.previous_receipt_id):null)))),
        item.status==='received'?actions(button('Withdraw submission',()=>versioned('Confirm withdrawal',
          [quiet(paper.title+' · '+venueName(item.venue_id)),quiet('The existing receipt stays in history.')],
          'Confirm withdrawal','submission.withdraw',{id:item.id},'Submission withdrawn.'))):null);
    }));
}
function bundlePanel(bundles) {
  return section('Bundles and scoped reviews',bundles.length?null:quiet('No bundle has been created.'),
    bundles.map(bundle=>{
      const reviews=state.requests.filter(item=>item.bundle_id===bundle.id);
      return el('article',{class:'desk-item'},el('h4',{},bundle.id),code(bundle.content_digest),
        quiet('Authors: '+bundle.author_person_ids.map(person).join(', ')),quiet('Materials: '+bundle.material_ids.join(', ')),
        reviews.length?el('ul',{},reviews.map(review=>el('li',{},
          name(review.scope)+' · '+person(review.recipient_person_id)+' ',badge(review.status),
          review.reply?el('details',{},el('summary',{},'Exact review reply'),quiet(review.reply.body),
            code(review.reply.content_digest),quiet(when(review.reply.at))):null,
          review.status==='pending'?button('Cancel review request',()=>versioned('Cancel review request',
            quiet(name(review.scope)+' · '+person(review.recipient_person_id)),'Confirm cancellation',
            'approval.cancel',{id:review.id},'Review request cancelled.')):null))):quiet('No scoped reviews for this bundle.'),
        actions(button('Request review',()=>requestReview(bundle)),button('Prepare submission',()=>prepareSubmission(bundle),true)));
    }));
}
function materialPanel(items) {
  return section('Materials and provenance',items.length?null:quiet('No materials have been added.'),
    items.map(item=>el('details',{class:'desk-item'},el('summary',{},item.id),
      quiet('Source: '+person(item.source_person_id)+' · '+when(item.created_at)),
      item.parent_id?quiet('Derived from '+item.parent_id):null,
      item.omitted_section_ids.length?quiet('Omitted: '+item.omitted_section_ids.join(', ')):null,
      el('ul',{},item.sections.map(part=>el('li',{},el('strong',{},part.id+': '),part.text))),
      actions(button('Derive public artifact',()=>derive(item))))));
}
function venuePanel(paper) {
  return section('Venue deadlines and abstracts',state.venues.map(venue=>el('article',{class:'desk-item'},
    el('h4',{},venue.label),quiet('Abstract: '+when(venue.abstract_before)),quiet('Submission: '+when(venue.submit_before)),
    quiet('Withdrawal: '+when(venue.withdraw_before)),
    state.abstracts.filter(item=>item.paper_id===paper.id&&item.venue_id===venue.id).map(item=>
      el('div',{},badge(item.status),' '+item.id,item.status==='registered'?
        actions(button('Cancel abstract',()=>versioned('Cancel abstract registration',quiet(venue.label),
          'Confirm cancellation','abstract.cancel',{id:item.id},'Abstract registration cancelled.'))):null)))));
}

run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  const session=await request('/session',token?{token}:undefined);
  csrf=session.csrf;
  if(token) history.replaceState(null,'',location.pathname);
  await refresh();
});
