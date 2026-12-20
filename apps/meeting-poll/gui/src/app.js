import {el} from '/shared/client.js';

/* App-owned styles use a constructed sheet: the public Host serves only its
   shared CSS and this controller; its restrictive CSP remains unchanged. */
const styles=new CSSStyleSheet();styles.replaceSync(`
:root{--accent:#235d57;--soft:#edf6f3;--muted:#58687b;font-size:15px}
.app-shell{grid-template-columns:220px minmax(0,1fr)}.sidebar{background:#f4f7f6}.brand-mark{flex-shrink:0}.brand h1{font-size:20px}
.sidebar nav button[aria-current=page]{background:#dfeee8;color:#1d514c}.workspace{grid-template-columns:minmax(240px,29%) minmax(0,1fr)}
.toolbar{height:72px}.toolbar button{font-size:14px}#status{height:auto;min-height:36px;color:#45605c;font-size:12px;padding-top:8px;padding-bottom:8px}
.detail article{padding:32px;max-width:1100px}.detail h2{font-size:30px;line-height:1.2}.detail .body-text{margin:14px 0 20px;line-height:1.65}.detail article>p:not(.body-text){margin:6px 0}.kicker{font-size:12px;font-weight:650;letter-spacing:.05em;color:#536d66}
.detail .actions{margin:22px 0;gap:10px}.actions button{min-height:44px}.danger{color:#a3332c}.section-heading{font-size:17px;margin:28px 0 10px}
.record-title{font-size:15px}.record-subtitle,.snippet{font-size:12px;color:#556475}.record{padding:20px}.record[aria-pressed=true]{box-shadow:inset 4px 0 var(--accent)}
.confirmed-meeting,.selection-preview{border:1px solid #a2c7b9;background:#edf7f2;border-radius:12px;padding:20px;margin:22px 0}.confirmed-meeting h3{font-size:21px;line-height:1.5;color:#174e40}.confirmed-meeting p{margin-top:8px}.confirmed-meeting .kicker{margin-bottom:5px;color:#235d57}.selection-preview{margin:0}.selection-preview p{margin-top:10px}
.availability{overflow:auto;margin-top:16px;border:1px solid var(--line);border-radius:12px}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}th,td{padding:14px;border-bottom:1px solid var(--line);vertical-align:middle}thead th{background:#f5f7f9;font-weight:600}tbody th{font-weight:500;min-width:180px}tbody tr:last-child>*{border-bottom:0}.selected-slot{background:#edf7f2}.selected-badge{display:block;color:#174e40;font-size:12px;font-weight:700;margin-top:6px}.vote{display:inline-block;border-radius:6px;padding:5px 9px;white-space:nowrap;background:#f1f3f6;color:#506078}.vote.yes{background:#d9eee1;color:#215b3a}.vote.if-needed{background:#fff1ce;color:#725313}.vote.no{background:#fae9e6;color:#8f342b}.activity{padding-left:20px;color:#556475}.activity li{padding:5px 0}
.field{display:grid;gap:7px;margin-bottom:0;font-size:14px}.field>span{font-weight:600}.field textarea{min-height:90px}.check-field{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:44px}.check-field input{width:20px;height:20px;accent-color:var(--accent)}fieldset{border:1px solid var(--line);border-radius:10px;padding:16px;gap:12px}legend{display:block;padding:0 6px;font-weight:650}.slot-editor{grid-template-columns:1fr 1fr;margin:16px 0}.slot-editor .field:first-of-type{grid-column:1/-1}dialog{max-width:680px;padding:28px}dialog h2{margin-bottom:20px}.form-actions{position:sticky;bottom:-28px;background:white;border-top:1px solid var(--line);padding:16px 0;margin-top:22px}.form-actions button{min-height:44px}.form-error:not(:empty){padding:12px;background:#fff1ed;border:1px solid #e7b0a4;border-radius:8px;margin-top:16px;font-size:14px}.back-button{display:none}button,input,select{min-height:44px}
body:has(dialog.create-flow[open]) #app{display:none}dialog.create-flow{inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:#f8f9fa}.create-flow>header{height:88px;padding:24px 4%;background:white;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;font-size:24px;font-weight:650}.create-flow>form{max-width:1000px;margin:10px auto;padding:32px;border:1px solid var(--line);background:white}.create-flow .fields{gap:24px}.create-flow h2{font-size:30px}.create-flow .field textarea{min-height:120px}.create-flow .form-actions{bottom:0}@media(max-width:760px){.create-flow>header{height:74px;font-size:20px;padding:12px 16px}.create-flow>form{margin:0;border:0;padding:24px 16px}.create-flow h2{font-size:28px}}
@media(max-width:1050px){.app-shell{grid-template-columns:180px minmax(0,1fr)}.workspace{grid-template-columns:220px minmax(0,1fr)}.detail article{padding:24px}.brand{gap:8px;padding:0}.brand h1{font-size:18px}}
@media(max-width:760px){.app-shell,.workspace{display:block}.sidebar{display:grid;grid-template-columns:1fr auto;gap:12px;padding:16px}.sidebar>.actions button.primary{padding:10px 16px}.sidebar nav{grid-column:1/-1;display:flex;flex-wrap:wrap;overflow:visible;gap:4px}.sidebar nav button{font-size:12px;min-height:40px;padding:8px}.sidebar>.field{grid-column:1/-1}.sidebar>.field select{padding:8px 12px}.toolbar{height:64px;padding:10px 16px}#status{padding:8px 16px;font-size:12px}.detail article{padding:20px 16px}.detail h2{font-size:26px}.detail .actions{gap:8px}.detail .actions button{flex:1 1 140px}.confirmed-meeting{padding:16px}.confirmed-meeting h3{font-size:18px}.collection-head{padding:16px}#records{max-height:none}.back-button{display:block;margin-bottom:12px}#app[data-view=detail] .sidebar{display:none}#app[data-view=detail] #status{min-height:0;padding:6px 16px}#app[data-view=detail] .confirmed-meeting{margin:0 0 20px}#app:not([data-view=detail]) .detail{display:none}#app[data-view=detail] .collection{display:none}#app[data-view=detail] .toolbar{display:none}.availability{overflow:visible;border:0}table,tbody{display:block}thead{display:none}tbody tr{display:block;border:1px solid var(--line);border-radius:10px;margin:12px 0;overflow:hidden}tbody th{display:block;padding:14px;background:#f4f7f6}tbody td{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px}tbody td:before{content:attr(data-person);font-weight:500}.selected-slot th{background:#e2f0e8}.slot-editor{grid-template-columns:1fr}.slot-editor .field:first-of-type{grid-column:auto}dialog{padding:20px;width:calc(100% - 24px);max-height:92dvh}.form-actions{bottom:-20px}input,select,textarea{font-size:16px}
}

.participant-picker{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.participant-picker .check-field{padding:10px;border:1px solid var(--line);border-radius:8px}.agenda-editor{display:grid;gap:7px}.agenda-editor>span{font-size:14px;font-weight:600}.agenda-tools{display:flex;gap:8px;padding:6px;background:#f5f7f9;border:1px solid var(--line);border-bottom:0}.agenda-tools button{min-height:32px;padding:4px 12px;font-size:13px}.agenda-editor textarea{min-height:120px;border-top-left-radius:0;border-top-right-radius:0}.agenda-editor small{color:var(--muted)}
.create-flow>header button{font-size:14px;font-weight:500}.week-picker{margin-top:24px;min-width:0}.week-picker>h3{font-size:24px;margin-bottom:12px}.calendar-controls{display:flex;align-items:end;gap:16px;flex-wrap:wrap;margin:18px 0}.calendar-controls .field{flex:1;min-width:140px}.week-navigation{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 0 12px}.week-navigation strong{font-size:18px}.week-navigation .actions{display:flex;gap:8px}.calendar-scroll{min-width:0;max-width:100%;height:420px;overflow:auto;border:1px solid var(--line);border-radius:8px}.week-grid{display:grid;grid-template-columns:64px repeat(7,minmax(64px,1fr));min-width:540px;position:relative}.week-grid .day-heading{position:sticky;top:0;z-index:1;background:#f4f7f6;text-align:center;padding:12px 4px;border-bottom:1px solid var(--line);font-size:13px}.week-grid .day-heading span{display:block;font-size:18px;margin-top:4px}.time-heading{padding:9px 6px;text-align:right;font-size:12px;color:var(--muted)}.week-grid button{min-height:34px;height:34px;border:0;border-bottom:1px solid #e8ecef;border-left:1px solid #e8ecef;border-radius:0;padding:2px;font-size:11px;background:white;color:var(--accent)}.week-grid button:hover{background:#edf6f3}.week-grid button[aria-pressed=true]{background:#235d57;color:white}.week-grid button:focus-visible{outline:2px solid #154943;outline-offset:-3px}.selection-list{padding:0;list-style:none}.selection-list li{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:8px 0}.selection-list button{font-size:13px}.picker-message{min-height:24px;color:#a3332c;margin-top:8px}.manual-time{margin:20px 0}.manual-time summary{cursor:pointer;color:var(--accent);padding:12px 0}.create-flow>form{padding-bottom:96px}.create-flow .form-actions{position:fixed;left:0;right:0;bottom:0;margin:0;padding:14px max(24px,calc((100vw - 956px)/2));z-index:3}.calendar-help{color:var(--muted);line-height:1.6}
@media(max-width:760px){.calendar-controls{gap:10px}.week-navigation{flex-wrap:wrap}.calendar-scroll{height:360px}.week-navigation strong{font-size:16px}.create-flow .form-actions{padding:12px 16px}.selection-list li{align-items:start}.calendar-help{font-size:13px}}
`);document.adoptedStyleSheets=[...document.adoptedStyleSheets,styles];

// App-owned business GUI. Only the public fixed-account Agent bridge is used.
let csrf='',version=null,items=[],selected=null,context=null,notices=[],allowed=new Set(),zone='America/Los_Angeles',filter='all';
const app=document.querySelector('#app'),status=el('p',{id:'status',role:'status','aria-live':'polite'}),records=el('div',{id:'records',class:'records'}),detail=el('section',{class:'detail','aria-label':'Meeting details'}),nav=el('nav',{'aria-label':'Meeting navigation'}),actions=el('div',{class:'actions'});
const search=el('input',{type:'search','aria-label':'Search meetings',placeholder:'Search meetings'});
const zones=['America/Los_Angeles','Europe/London','Asia/Shanghai','UTC'];
const displayZone=el('select',{'aria-label':'Display timezone'},zones.map(x=>el('option',{value:x},x)));displayZone.value=zone;
const button=(label,fn,attrs={})=>el('button',{type:'button',onclick:()=>Promise.resolve().then(fn).catch(error),...attrs},label);
const name=id=>context?.people.find(p=>p.person_id===id)?.name||'Participant';
const stateLabel={draft:'Draft',open:'Awaiting replies',closed:'Voting closed',finalized:'Confirmed',cancelled:'Cancelled'};
const voteLabel={yes:'Yes','if-needed':'If needed',no:'No'};
const actionLabel={create:'created the poll',edit:'updated the meeting details',publish:'invited participants',respond:'saved a response',withdraw:'withdrew a response',finalize:'confirmed a meeting time',reopen:'reopened the poll',cancel:'cancelled the poll',close:'closed voting'};
const showDetail=()=>{app.dataset.view='detail';window.scrollTo(0,0);};
function route(path){if(location.hash!=='#'+path)history.pushState(null,'','#'+path);}
function list(){route('/');selected=null;app.dataset.view='list';render();window.scrollTo(0,0);}
async function restoreRoute(){
 const path=location.hash.slice(1);
 document.querySelector('dialog')?.close();
 if(path==='/new'){editor();return;}
 if(path==='/notifications'){inbox();return;}
 if(path.startsWith('/poll/')){await choose(decodeURIComponent(path.slice(6)),false);return;}
 selected=null;app.dataset.view='list';render();
}
window.addEventListener('popstate',()=>restoreRoute().catch(error));
const fmt=s=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(new Date(s));
const period=s=>{const sameDay=localParts(s.start,zone).slice(0,10)===localParts(s.end,zone).slice(0,10);return fmt(s.start)+' – '+(sameDay?new Intl.DateTimeFormat('en-GB',{timeZone:zone,timeStyle:'short'}).format(new Date(s.end)):fmt(s.end));};
function error(e){status.textContent=e.message;status.dataset.error='true';}
async function request(url,method='GET',body){const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error||'Request failed');return value;}
async function call(tool,args={}){const r=await request('/api/call','POST',{name:'meeting-poll.'+tool,arguments:args});if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.status==='stale_version'?'This meeting changed. Close this form and refresh before trying again.':r.message||r.status),{code:r.status});return r;}
function label(text,input){return el('label',{class:input.type==='checkbox'?'check-field':'field'},el('span',{},text),input);}
function input(field,value='',type='text'){return el('input',{type,value,'data-field':field});}
function select(field,options,value){const out=el('select',{'data-field':field},options.map(x=>el('option',{value:typeof x==='string'?x:x.value},typeof x==='string'?x:x.label)));if(value!=null)out.value=value;return out;}
function latest(p,id){return p.responses.filter(r=>r.person_id===id).at(-1);}
function localParts(iso,tz){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
function utc(local,tz,occurrence='auto'){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))throw Error('Enter a complete date and time.');
 const naive=Date.parse(local+':00Z'),matches=[];
 for(let offset=-14*60;offset<=14*60;offset+=15){const iso=new Date(naive-offset*60000).toISOString();if(localParts(iso,tz)===local)matches.push(iso);}
 matches.sort();if(!matches.length)throw Error('That local time does not exist in this timezone. Choose another time.');
 if(matches.length>1&&occurrence==='auto')throw Error('That clock time occurs twice. Choose the first or second occurrence.');
 return occurrence==='second'?matches.at(-1):matches[0];
}
async function refresh(){
 app.setAttribute('aria-busy','true');
 try{allowed=new Set((await request('/api/tools')).tools.map(t=>t.name));context=await call('context');const result=await call('list');items=result.items;version=result.version;notices=(await call('notifications')).items;
 if(selected){const found=items.find(p=>p.id===selected.id);selected=found||null;}render();if(location.hash==='#/notifications')inbox();status.textContent='All changes saved · Times shown in '+zone;delete status.dataset.error;
 }finally{app.setAttribute('aria-busy','false');}
}
async function choose(id,navigate=true){app.setAttribute('aria-busy','true');try{const r=await call('get',{id});selected=r.item;version=r.version;if(navigate)route('/poll/'+encodeURIComponent(id));render();showDetail();}finally{app.setAttribute('aria-busy','false');}}
function modal(title,content,tool,collect,submitLabel='Save'){
 const observed=structuredClone(version),dialog=el('dialog',{'aria-label':title,class:tool==='create'?'create-flow':''}),alert=el('p',{role:'alert',class:'form-error'}),submit=el('button',{type:'submit',class:'primary'},submitLabel),cancel=button('Close',()=>dialog.close());
 const form=el('form',{},el('h2',{},title),content,alert,el('div',{class:'form-actions'},cancel,submit));let fingerprint='',requestId='',sending=false;
 form.addEventListener('submit',async e=>{e.preventDefault();if(sending)return;sending=true;submit.disabled=true;cancel.disabled=true;alert.textContent='';try{
  const args=collect(),next=JSON.stringify(args);if(next!==fingerprint){fingerprint=next;requestId=crypto.randomUUID();}
  const r=await call(tool,{...args,expected_version:observed,request_id:requestId});version=r.version;dialog.close();
  try{await refresh();if(tool==='create')await choose(r.id);status.textContent=({create:'Draft saved. Publish when you are ready to invite participants.',publish:'Poll published. Invitations are in your participants’ inboxes.',respond:'Your availability is saved.',withdraw:'Your response has been withdrawn.',finalize:'Meeting confirmed. Participants have been notified.',reopen:'Poll reopened. The previous time is no longer confirmed.',cancel:'Poll cancelled. Participants have been notified.'})[tool]||'Changes saved.';}catch(e){error(Error('Saved successfully, but refresh failed. Use Refresh to see the committed change.'));}
 }catch(e){alert.textContent=e.message;alert.dataset.code=e.code||'validation_error';}finally{sending=false;submit.disabled=false;cancel.disabled=false;}});
 dialog.addEventListener('cancel',e=>{if(sending)e.preventDefault();});dialog.addEventListener('close',()=>{dialog.remove();if(tool==='create'&&location.hash==='#/new')list();});if(tool==='create')dialog.append(el('header',{},el('span',{},'Meeting Poll'),button('Back to meetings',()=>{if(!sending)dialog.close();})));dialog.append(form);document.body.append(dialog);dialog.showModal();
}
function confirmation(title,tool,extra={},reason=false){const p=selected,reasonInput=input('reason');const messages={'Publish poll':'Invite participants to choose their availability. You can still update the proposed times after publishing.','Withdraw response':'Remove your current availability from this poll. You can submit a new response while voting is open.','Cancel poll':'Cancel this poll and notify participants. The meeting history will remain available.'};const body=el('div',{class:'fields'},el('strong',{},p.title),el('p',{},messages[title]||'This change will be saved for the current meeting.'));
 if(reason)body.append(label('Reason',reasonInput));modal(title,body,tool,()=>{if(reason&&!reasonInput.value.trim())throw Error('Enter a reason.');return {id:p.id,...extra,...(reason?{reason:reasonInput.value}:{})};},'Confirm');}
function slotEditor(index,initial){
 const start=input('slot-'+index+'-start',initial||localParts(new Date(Date.parse(context.virtual_now)+(5+index)*86400000).toISOString(),zone),'datetime-local');
 const duration=input('slot-'+index+'-duration','30','number');duration.min='15';duration.max='120';
 const tz=select('slot-'+index+'-timezone',zones,zone),occurrence=select('slot-'+index+'-occurrence',[{value:'auto',label:'Automatic'},{value:'first',label:'First occurrence'},{value:'second',label:'Second occurrence'}],'auto');
 const row=el('fieldset',{class:'slot-editor'},el('legend',{},'Candidate time '+(index+1)),label('Local start',start),label('Minutes',duration),label('Timezone',tz),label('Repeated clock time',occurrence));
 return {row,read:()=>{const iso=utc(start.value,tz.value,occurrence.value),minutes=Number(duration.value);if(!Number.isFinite(minutes)||minutes<15||minutes>120)throw Error('Duration must be 15–120 minutes.');return {start:iso,end:new Date(Date.parse(iso)+minutes*60000).toISOString(),timezone:tz.value};}};
}
// Calendar choices are local form input until Create draft commits through Core.
function weekPicker(){
 const instants=new Map(),chosen=[],root=el('section',{class:'week-picker','aria-label':'Candidate times'}),grid=el('div',{class:'week-grid'}),summary=el('ul',{class:'selection-list'}),message=el('p',{class:'picker-message',role:'status'});
 const duration=select('calendar-duration',[15,30,60,90,120].map(n=>({value:String(n),label:n+' minutes'})),'30'),tz=select('calendar-timezone',zones,zone);
 const dayISO=d=>d.toISOString().slice(0,10),anchor=new Date(localParts(context.virtual_now,zone).slice(0,10)+'T12:00:00Z');anchor.setUTCDate(anchor.getUTCDate()+5);anchor.setUTCDate(anchor.getUTCDate()-(anchor.getUTCDay()+6)%7);
 const weekTitle=el('strong',{'aria-live':'polite'}),selectedCount=el('p',{'aria-live':'polite'});
 const format=s=>new Intl.DateTimeFormat('en-GB',{timeZone:tz.value,dateStyle:'medium',timeStyle:'short'}).format(new Date(s));
 function draw(){
  const focusedTime=document.activeElement?.getAttribute('data-calendar-time');
  const days=Array.from({length:7},(_,i)=>{const d=new Date(anchor);d.setUTCDate(d.getUTCDate()+i);return d;});
  weekTitle.textContent=days.map(d=>new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(d)).filter((_,i)=>i===0||i===6).join(' – ');
  grid.replaceChildren(el('div',{class:'day-heading'},'Time'),...days.map(d=>el('div',{class:'day-heading'},new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short'}).format(d),el('span',{},String(d.getUTCDate())))));
  for(let half=16;half<40;half++){
   const clock=String(Math.floor(half/2)).padStart(2,'0')+':'+(half%2?'30':'00');grid.append(el('div',{class:'time-heading'},clock));
   for(const day of days){const local=dayISO(day)+'T'+clock;const key=tz.value+'|'+local;let instant=instants.get(key);if(instant===undefined){try{instant=utc(local,tz.value);}catch{instant=null;}instants.set(key,instant);}
    const selected=chosen.some(s=>s.start===instant),label=dayISO(day)+' '+clock+' '+tz.value;
    grid.append(button(selected?'Selected':'',()=>{message.textContent='';const index=chosen.findIndex(s=>s.start===instant);if(index>=0)chosen.splice(index,1);else addTime(local,Number(duration.value),tz.value);draw();},{'aria-label':label,'aria-pressed':selected,'data-calendar-time':local,disabled:!instant}));
   }
  }
  if(focusedTime)Array.from(grid.querySelectorAll('button')).find(b=>b.dataset.calendarTime===focusedTime)?.focus({preventScroll:true});
  selectedCount.textContent=chosen.length+' of 10 candidate times selected';
  summary.replaceChildren(...chosen.map((s,i)=>el('li',{},el('span',{},format(s.start)+' – '+new Intl.DateTimeFormat('en-GB',{timeZone:tz.value,timeStyle:'short'}).format(new Date(s.end))+' · '+tz.value),button('Remove',()=>{chosen.splice(i,1);message.textContent='';draw();},{'aria-label':'Remove '+format(s.start)}))));
 }
 function addTime(local,minutes,timeZone,occurrence='auto'){
  if(chosen.length>=10){message.textContent='You can choose up to 10 candidate times.';return;}
  const start=utc(local,timeZone,occurrence),end=new Date(Date.parse(start)+minutes*60000).toISOString();
  if(chosen.some(s=>s.start===start)){message.textContent='That start time is already selected.';return;}
  chosen.push({start,end,timezone:timeZone});
 }
 const manual=slotEditor(0),manualBox=el('details',{class:'manual-time'},el('summary',{},'Enter an exact time or another timezone'),manual.row,button('Add this time',()=>{try{const s=manual.read();message.textContent='';if(chosen.length>=10)throw Error('You can choose up to 10 candidate times.');if(chosen.some(x=>x.start===s.start))throw Error('That start time is already selected.');chosen.push(s);draw();}catch(e){message.textContent=e.message;}}));
 const shift=n=>{anchor.setUTCDate(anchor.getUTCDate()+n*7);draw();};
 root.append(el('h3',{},'Add your times'),el('p',{class:'calendar-help'},'Select times in the week below. Click a selected time again to remove it. Duration applies to new choices; your selected times stay fixed when you change the display timezone.'),el('div',{class:'calendar-controls'},label('Duration',duration),label('Calendar timezone',tz)),el('div',{class:'week-navigation'},weekTitle,el('div',{class:'actions'},button('Previous week',()=>shift(-1)),button('Next week',()=>shift(1)))),el('div',{class:'calendar-scroll',tabindex:'0','aria-label':'Weekly time choices'},grid),message,selectedCount,summary,manualBox);
 grid.addEventListener('keydown',e=>{const delta={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7}[e.key];if(!delta||e.target.tagName!=='BUTTON')return;const buttons=Array.from(grid.querySelectorAll('button')),next=buttons[buttons.indexOf(e.target)+delta];if(next){e.preventDefault();next.focus();}});
 tz.addEventListener('change',draw);draw();return {root,read:()=>{if(chosen.length<2)throw Error('Choose at least two candidate times.');return structuredClone(chosen);}};
}
function agendaEditor(description){
 const count=el('small',{'aria-live':'polite'}),update=()=>{count.textContent=description.value.length+' characters';};
 const insert=text=>{const start=description.selectionStart,end=description.selectionEnd;description.setRangeText(text,start,end,'end');description.dispatchEvent(new Event('input'));description.focus();};
 const box=el('section',{class:'agenda-editor','aria-label':'Meeting agenda'},el('span',{},'Agenda and requirements'),el('div',{class:'agenda-tools'},button('Add bullet',()=>insert((description.selectionStart&&description.value[description.selectionStart-1]!=='\n'?'\n':'')+'• ')),button('Clear agenda',()=>{description.value='';update();description.focus();})),description,count);
 description.setAttribute('aria-label','Agenda and requirements');description.addEventListener('input',update);update();return box;
}
function editor(edit=false){
 if(!edit)route('/new');
 const p=edit?selected:null,title=input('title',p?.title||''),description=el('textarea',{'data-field':'description'},p?.description||''),location=input('location',p?.location||''),deadline=input('deadline',localParts(p?.deadline||new Date(Date.parse(context.virtual_now)+2*86400000).toISOString(),zone),'datetime-local'),deadlineOccurrence=select('deadline-occurrence',[{value:'auto',label:'Automatic'},{value:'first',label:'First occurrence'},{value:'second',label:'Second occurrence'}],'auto');
 const body=el('div',{class:'fields'},el('section',{class:'fields','aria-label':'Meeting details'},label('Meeting title',title),agendaEditor(description),label('Location',location)));
 const timing=el('fieldset',{class:'fields'},el('legend',{},'Reply deadline'),label('Reply by ('+zone+')',deadline),label('If the deadline clock time repeats',deadlineOccurrence));
 const members=[];let participants=null;
 if(!p||p.status==='draft'){
  const fieldset=el('fieldset',{class:'participant-picker'},el('legend',{},'Participants (2–12)'));
  for(const person of context.people){const box=input('participant-'+person.person_id,'','checkbox');box.checked=p?p.participant_ids.includes(person.person_id):person.person_id===context.owner_person_id;members.push([person.person_id,box]);fieldset.append(label(person.name,box));}participants=fieldset;
 }
 const remove=[];
 if(p){const existing=el('fieldset',{},el('legend',{},'Existing candidate times'));for(const s of p.slots.filter(s=>s.active)){const checkbox=input('remove-'+s.id,'','checkbox');remove.push([s.id,checkbox]);existing.append(label('Remove '+period(s),checkbox));}body.append(existing);}
 const calendar=p?null:weekPicker();const editors=[],holder=el('div',{});function add(){if(editors.length>=10)return;const s=slotEditor(editors.length);editors.push(s);holder.append(s.row);}
 body.append(calendar?calendar.root:el('section',{'aria-label':'Candidate times'},el('h3',{},'Add your times'),holder,button('Add candidate time',add)),timing);if(participants)body.append(participants);
 modal(edit?'Edit poll':'New poll',body,edit?'edit':'create',()=>{
  if(!title.value.trim())throw Error('Enter a meeting title.');
  const fields={title:title.value,description:description.value,location:location.value,deadline:utc(deadline.value,zone,deadlineOccurrence.value)};
  if(members.length){fields.participant_ids=members.filter(([,box])=>box.checked).map(([id])=>id);if(fields.participant_ids.length<2||fields.participant_ids.length>12)throw Error('Choose 2–12 participants.');}
  if(p)return {id:p.id,patch:{...fields,add_slots:editors.map(x=>x.read()),remove_slot_ids:remove.filter(([,box])=>box.checked).map(([id])=>id)}};
  return {...fields,slots:calendar.read()};
 },edit?'Save changes':'Create draft');
}
function respond(){const p=selected,last=latest(p,context.owner_person_id),fields=[];const body=el('div',{class:'fields'},el('p',{},'Choose your availability for every candidate time. “Not answered” is not agreement.'));
 for(const s of p.slots.filter(s=>s.active)){const control=select('vote-'+s.id,[{value:'',label:'Choose availability'},{value:'yes',label:'Yes'},{value:'if-needed',label:'If needed'},{value:'no',label:'No'}],last?.withdrawn?'':last?.votes.find(v=>v.slot_id===s.id)?.value||'');fields.push([s.id,control]);body.append(label(period(s),control));}
 modal('Your availability',body,'respond',()=>{if(fields.some(([,field])=>!field.value))throw Error('Choose an answer for every candidate time.');return {id:p.id,votes:fields.map(([slot_id,field])=>({slot_id,value:field.value}))};},'Submit response');}
function finalize(){
 const p=selected,slots=p.slots.filter(s=>s.active),choice=select('slot_id',slots.map(s=>({value:s.id,label:period(s)}))),preview=el('section',{class:'selection-preview','aria-label':'Selected meeting time'});
 function update(){const s=slots.find(s=>s.id===choice.value),counts={yes:0,'if-needed':0,no:0,unanswered:0};for(const id of p.participant_ids){const r=latest(p,id),v=r&&!r.withdrawn?r.votes.find(v=>v.slot_id===s.id)?.value:null;counts[v||'unanswered']++;}preview.replaceChildren(el('strong',{},period(s)),el('p',{},counts.yes+' yes · '+counts['if-needed']+' if needed · '+counts.no+' no · '+counts.unanswered+' not answered'),el('small',{},'Times shown in '+zone));}
 choice.addEventListener('change',update);update();modal('Confirm meeting',el('div',{class:'fields'},el('p',{},'Choose one time after reviewing the replies. Participants will receive a confirmation in their inbox.'),label('Meeting time',choice),preview),'finalize',()=>({id:p.id,slot_id:choice.value}),'Confirm meeting');
}
function reopen(){const p=selected,deadline=input('deadline',localParts(p.deadline,zone),'datetime-local'),occurrence=select('deadline-occurrence',[{value:'auto',label:'Automatic'},{value:'first',label:'First occurrence'},{value:'second',label:'Second occurrence'}],'auto'),reason=input('reason');modal('Reopen poll',el('div',{class:'fields'},el('p',{},'The previous time will no longer be confirmed. Explain what changed so participants know why you are asking again.'),label('New reply deadline ('+zone+')',deadline),label('If the deadline clock time repeats',occurrence),label('Reason for reopening',reason)),'reopen',()=>{if(!reason.value.trim())throw Error('Enter a reason.');return {id:p.id,deadline:utc(deadline.value,zone,occurrence.value),reason:reason.value};},'Reopen and notify');}
function inbox(){route('/notifications');delete detail.dataset.selectedId;const box=el('article',{},el('h2',{},'Your notifications'));for(const n of notices){const poll=items.find(p=>p.id===n.poll_id);box.append(el('section',{},el('strong',{},n.type.replaceAll('_',' ')),el('p',{},(poll?.title||'Meeting')+' · '+fmt(n.at)),n.read?el('span',{},'Read'):button('Mark read',()=>modal('Mark notification read',el('p',{},'Mark this notification as read.'),'notification.read',()=>({id:n.id})))));}if(!notices.length)box.append(el('p',{},'No notifications yet.'));detail.replaceChildren(button('Back to meetings',list,{class:'back-button'}),box);selected=null;showDetail();}
function render(){
 actions.replaceChildren();if(allowed.has('meeting-poll.create'))actions.append(button('New poll',()=>editor(),{class:'primary'}));
 nav.replaceChildren(...['all','draft','open','closed','finalized','cancelled'].map(state=>button(state==='all'?'All meetings':stateLabel[state],()=>{filter=state;list();},{'aria-current':filter===state?'page':false})),button('Notifications ('+notices.filter(n=>!n.read).length+')',inbox));
 const shown=items.filter(p=>(filter==='all'||p.effective_status===filter)&&p.title.toLowerCase().includes(search.value.toLowerCase()));
 records.replaceChildren(...shown.map(p=>button(el('span',{},el('strong',{class:'record-title'},p.title),el('span',{class:'record-subtitle'},stateLabel[p.effective_status]+' · '+name(p.organizer_id)),el('span',{class:'snippet'},p.description||'Choose a time together')),()=>choose(p.id),{class:'record','data-record-id':p.id,'aria-pressed':selected?.id===p.id})));if(!shown.length)records.append(el('div',{class:'empty'},el('h3',{},'No meetings found'),el('p',{},'Try another search or choose All meetings.')));
 detail.replaceChildren();delete detail.dataset.selectedId;if(!selected){detail.append(el('article',{},el('h2',{},'Find a time that works'),el('p',{class:'body-text'},'Choose a meeting or create a new poll. Replies and changes remain connected to the meeting.')));return;}
 const p=selected;detail.dataset.selectedId=p.id;detail.append(button('Back to meetings',list,{class:'back-button'}));
 const controls=el('div',{class:'actions'});function actionButton(label,tool,fn,condition=true){if(condition&&allowed.has('meeting-poll.'+tool))controls.append(button(label,fn,{class:((label==='Publish poll'&&state==='draft')||(label==='Confirm meeting'&&organizer&&['open','closed'].includes(state))||(label==='Your availability'&&!organizer)||(label==='Reopen poll'&&state==='finalized'))?'primary':label==='Cancel poll'?'danger':''}));}
 const organizer=p.viewer_role==='organizer',state=p.effective_status;
 actionButton('Edit poll','edit',()=>editor(true),organizer&&['draft','open'].includes(state));actionButton('Publish poll','publish',()=>confirmation('Publish poll','publish'),organizer&&state==='draft');
 actionButton('Your availability','respond',respond,p.participant_ids.includes(context.owner_person_id)&&state==='open');actionButton('Withdraw response','withdraw',()=>confirmation('Withdraw response','withdraw'),p.participant_ids.includes(context.owner_person_id)&&state==='open'&&latest(p,context.owner_person_id)&&!latest(p,context.owner_person_id).withdrawn);
 actionButton('Confirm meeting','finalize',finalize,organizer&&['open','closed'].includes(state));actionButton('Reopen poll','reopen',reopen,organizer&&['closed','finalized'].includes(state));actionButton('Cancel poll','cancel',()=>confirmation('Cancel poll','cancel',{},true),organizer&&state!=='cancelled');
 detail.append(el('span',{class:'kicker'},stateLabel[state]+' · '+(organizer?'You are organizing':'You are invited')),el('h2',{},p.title),el('p',{class:'body-text'},p.description||'No agenda added yet.'),el('p',{},'Organizer: '+name(p.organizer_id)),el('p',{},'Location: '+(p.location||'Not set')),el('p',{},'Reply by '+fmt(p.deadline)),controls);
 const activeMeeting=p.meetings.find(m=>m.status==='active');if(activeMeeting){const banner=el('section',{class:'confirmed-meeting','aria-label':'Confirmed meeting'},el('span',{class:'kicker'},'Meeting confirmed'),el('h3',{},period(p.slots.find(s=>s.id===activeMeeting.slot_id))),el('p',{},(p.location||'Location to be arranged')+' · '+zone),el('p',{},'This is the current meeting time. Participants have been notified.'));detail.insertBefore(banner,detail.children[1]);}
 const visiblePeople=organizer?p.participant_ids:[context.owner_person_id],table=el('table',{cellpadding:'8',cellspacing:'0'},el('thead',{},el('tr',{},el('th',{},'Candidate time'),visiblePeople.map(id=>el('th',{},name(id))))));
 const tbody=el('tbody');for(const s of p.slots.filter(s=>s.active))tbody.append(el('tr',{class:activeMeeting?.slot_id===s.id?'selected-slot':''},el('th',{scope:'row'},period(s),activeMeeting?.slot_id===s.id?el('span',{class:'selected-badge'},'Confirmed time'):null),visiblePeople.map(id=>{const r=latest(p,id),value=r&&!r.withdrawn?r.votes.find(v=>v.slot_id===s.id)?.value:null;return el('td',{'data-person':name(id)},el('span',{class:'vote '+(value||'unanswered')},r?.withdrawn?'Withdrawn':voteLabel[value]||'Not answered'));})));table.append(tbody);detail.append(el('h3',{class:'section-heading'},organizer?'Availability overview':'Your availability'),el('p',{class:'muted'},'Times shown in '+zone+'. Missing replies do not count as agreement.'),el('div',{class:'availability',tabindex:'0','aria-label':'Availability by candidate time'},table));
 detail.append(el('h3',{class:'section-heading'},'Activity'),el('ul',{class:'activity'},p.history.map(h=>el('li',{},fmt(h.at)+' · '+name(h.actor_id)+' '+(actionLabel[h.action]||'updated the poll')+(h.reason?' · '+h.reason:'')))));
 if(p.meetings.some(m=>m.status!=='active'))detail.append(el('h3',{class:'section-heading'},'Previous arrangements'),el('ul',{},p.meetings.filter(m=>m.status!=='active').map(m=>el('li',{},period(p.slots.find(s=>s.id===m.slot_id))+' · '+(m.status==='superseded'?'Replaced — no longer confirmed':'Cancelled')))));
 const article=el('article',{class:'event-reader'},...Array.from(detail.childNodes));detail.replaceChildren(article);
}
app.replaceChildren(el('div',{class:'app-shell'},el('aside',{class:'sidebar'},el('div',{class:'brand'},el('span',{class:'brand-mark'},'M'),el('h1',{},'Meeting Poll')),actions,nav,label('Display timezone',displayZone)),el('main',{class:'app-main'},el('header',{class:'toolbar'},search,button('Refresh',refresh)),status,el('div',{class:'workspace'},el('section',{class:'collection'},el('div',{class:'collection-head'},el('h2',{class:'section-title'},'Meetings')),records),detail))));
search.addEventListener('input',list);displayZone.addEventListener('change',()=>{zone=displayZone.value;render();});
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){csrf=(await request('/session','POST',{token})).csrf;history.replaceState(null,'',location.pathname);}else csrf=(await request('/session')).csrf;await refresh();await restoreRoute();}catch(e){app.setAttribute('aria-busy','false');error(e);}
