import {mount,el,date,tag,textBlock,metadata} from '/shared/client.js';
// Times show on the phone's clock (the device time zone from notify.focus.get), not the browser's.
let zone;
const inZone=(value,options)=>{try{return date(value,{...options,timeZone:zone});}catch{return date(value,options);}};
const time=value=>inZone(value,{hour:'numeric',minute:'2-digit'});
const clock=value=>inZone(value,{month:undefined,day:undefined,hour:'numeric',minute:'2-digit'});
const day=value=>inZone(value,{weekday:'long',month:'long',day:'numeric'});
const zoneName=()=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName').value;}catch{return zone||'';}};
// A sending App's ID read as a name ("order-notifier" → "Order Notifier"); reminders come from Notify itself.
const appName=item=>item.source.kind==='push'?String(item.source.app_id).split(/[-_.]+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' '):'Reminders';
// App-owned interaction catalog and presentation. The Host only supplies an Agent connection,
// so focus, silence and dismissal (user actions applied by Infra) are shown but not editable here.
const statusLabel={scheduled:'Upcoming',delivered:'Delivered',silenced:'Arrived silently',cancelled:'Cancelled'};
export const config={
 id:'notify',title:'Notifications',description:'Reminders you have set and the notifications that reached the phone.',
 list:'notify.reminder.list',collection:'items',listArgs:{},get:'notify.reminder.get',item:'item',
 heading:r=>r.title,subtitle:r=>statusLabel[r.status]+' · '+time(r.fired_at||r.fire_at),
 labels:{fire_at:'Remind at',body:'Details',actionable:'Needs action',calendar_account_id:'Calendar account',
  calendar_event_id:'Calendar event',event_start:'Event starts',minutes_before:'Minutes before the event'},
 actions:[
  {label:'New reminder',tool:'notify.reminder.create',primary:true,success:'Reminder scheduled.'},
  {label:'Edit reminder',tool:'notify.reminder.update',selected:true,available:r=>r.status==='scheduled',
   // fire_at stays empty: the browser time control holds only minutes, so prefilling it would
   // resubmit a rounded time on a text-only edit and detach a Calendar anchor.
   prefill:r=>({patch:{title:r.title,body:r.body,actionable:r.actionable}}),success:'Reminder updated.'},
  {label:'Cancel reminder',tool:'notify.reminder.cancel',selected:true,available:r=>r.status==='scheduled',success:'Reminder cancelled.'}
 ]
};

function quietBanner(ui){
 const f=ui.aux.focus;if(!f)return null;
 const label=f.quiet_reason==='silence'?'Silenced until '+time(f.device.silence_until)+'. Notifications arrive silently.':f.quiet_reason==='focus'?
  (f.device.focus.find(w=>w.id===f.focus_id)?.label||'Focus')+' focus is on. Notifications arrive silently.':'Notifications are on.';
 return el('p',{class:'quiet-banner'+(f.quiet_now?' quiet':''),role:'note'},el('span',{'aria-hidden':'true'},f.quiet_now?'☾':'●'),label);
}
function feedCard(item,ui){
 const read=item.read_at!==null,from=appName(item);
 const state=[item.delivery==='silenced'?'Arrived silently':null,item.dismissed_at?'Dismissed':null].filter(Boolean).join(' · ');
 let mark=null;
 if(read)mark=el('span',{class:'read-state'},'✓ Read');
 else if(ui.has('notify.feed.mark_read')){
  mark=el('button',{type:'button'},'Mark read');
  mark.addEventListener('click',async()=>{mark.disabled=true;try{await ui.perform('notify.feed.mark_read',{id:item.id});}catch(e){mark.disabled=false;ui.error(e);}});
 }
 return el('article',{class:'notice'+(read?' read':' unread')+(item.dismissed_at?' dismissed':''),'aria-label':from+': '+item.title},
  el('div',{class:'notice-head'},el('span',{class:'app-icon','data-source':item.source.kind==='push'?item.source.app_id:'reminders','aria-hidden':'true'},from.charAt(0)),
   el('span',{class:'notice-app'},from),el('time',{datetime:item.arrived_at},time(item.arrived_at))),
  el('strong',{class:'notice-title'},item.title),
  item.body?el('p',{class:'notice-body'},item.body):null,
  el('div',{class:'notice-foot'},el('small',{},state),mark));
}
function reminderRow(r,ui){
 const done=r.status!=='scheduled';
 return ui.record(r,el('span',{class:'ring'+(r.status==='cancelled'?' cancelled':done?' done':''),'aria-hidden':'true'}),
  el('span',{class:'reminder-text'},el('span',{class:'record-title'},r.title),
   el('span',{class:'record-subtitle'},(r.status==='scheduled'?'':statusLabel[r.status]+' · ')+clock(r.fired_at||r.fire_at)),
   r.actionable||r.anchor?el('span',{class:'reminder-flags'},r.actionable?el('span',{class:'flag'},'Needs action'):null,r.anchor?el('span',{class:'flag calendar'},r.anchor.minutes_before+' min before an event'):null):null));
}
// Reminders grouped under the phone's date, as a scheduled list shows them.
function byDay(items,ui){
 const out=[];let last=null;
 for(const r of [...items].sort((a,b)=>Date.parse(a.fired_at||a.fire_at)-Date.parse(b.fired_at||b.fire_at))){
  const d=day(r.fired_at||r.fire_at);if(d!==last){out.push(el('h3',{class:'day-head'},d));last=d;}
  out.push(reminderRow(r,ui));
 }
 return out;
}
Object.assign(config,{
 symbol:'◔',searchLabel:'Search reminders',initialSection:'upcoming',
 load:async ui=>{
  const aux={
   feed:ui.has('notify.feed.list')?(await ui.call('notify.feed.list',{include_dismissed:true})).items:[],
   focus:ui.has('notify.focus.get')?await ui.call('notify.focus.get',{}).then(f=>{zone=f.device?.timezone;return f;}):null
  };
  // The shared sidebar footer names the device whose clock the page uses.
  const foot=typeof document!=='undefined'&&document.querySelector('.sidebar-foot');
  if(foot&&zone){foot.querySelector('.avatar').textContent='◔';foot.querySelector('strong').textContent='This phone';foot.querySelector('small').textContent='Times in '+zoneName();}
  return aux;
 },
 sections:()=>[
  {id:'upcoming',label:'Upcoming',symbol:'◷',filter:r=>r.status==='scheduled'},
  {id:'feed',label:'Lock screen',symbol:'▤',filter:()=>false,count:false}, // the feed is not a reminder list
  {id:'fired',label:'Fired',symbol:'✓',filter:r=>r.status==='delivered'||r.status==='silenced'},
  {id:'cancelled',label:'Cancelled',symbol:'×',filter:r=>r.status==='cancelled'}
 ],
 renderList:(items,ui)=>{
  if(ui.section==='feed'){
   const feed=ui.aux.feed||[],unread=feed.filter(f=>f.read_at===null).length;
   const count=typeof document!=='undefined'&&document.querySelector('.collection-count');
   if(count)count.textContent=unread?unread+' unread':'All read';
   return el('div',{class:'lock'},quietBanner(ui),...feed.map(f=>feedCard(f,ui)),feed.length?null:el('p',{class:'empty'},'No notifications.'));
  }
  if(!items.length)return el('div',{class:'empty'},el('h3',{},{upcoming:'No upcoming reminders',fired:'Nothing has fired yet',cancelled:'No cancelled reminders'}[ui.section]||'No reminders'),
   el('p',{},ui.section==='upcoming'?'Use New reminder to add one.':'Reminders move here on their own.'));
  return el('div',{},...byDay(items,ui));
 },
 view:r=>el('article',{},el('span',{class:'kicker'},statusLabel[r.status]),el('h2',{},r.title),
  el('div',{class:'tags'},r.actionable?tag('Needs action'):null,r.anchor?tag('Calendar'):null),
  textBlock(r.body||'No details'),metadata('Remind at',day(r.fire_at)+', '+clock(r.fire_at)),
  r.fired_at?metadata('Reached the phone',time(r.fired_at)+(r.status==='silenced'?' (silently)':'')):null,
  r.anchor?metadata('Calendar event',r.anchor.minutes_before+' min before '+time(r.anchor.event_start)):null),
 field:name=>name==='patch.fire_at'?{help:'Leave empty to keep the current time. A new time replaces any Calendar anchor.'}:
  {},
 emptyView:ui=>{
  if(ui.section==='feed'){
   const feed=ui.aux.feed||[],unread=feed.filter(f=>f.read_at===null).length,quiet=feed.filter(f=>f.delivery==='silenced').length;
   return el('div',{class:'empty'},el('h3',{},unread?unread+' unread of '+feed.length+' notifications':'All '+feed.length+' notifications read'),
    el('p',{},(quiet?quiet+' arrived silently during Focus or silence. ':'')+'Mark read keeps a notification here and shows it as seen.'));
  }
  return el('div',{class:'empty'},el('h3',{},'Select a reminder'),el('p',{},'Its time, details and any Calendar event appear here.'));
 },
 sectionAfter:tool=>tool==='notify.reminder.cancel'?'cancelled':tool==='notify.reminder.create'?'upcoming':null
});
// Notify's own styles. The Host serves only index.html and this file under a style-src 'self' policy,
// so they are added as a constructed stylesheet rather than an inline <style> element.
const css=`
body[data-app=notify] label.field[hidden]{display:none}/* Notify: a scheduled reminder list and a lock-screen notification stack. */
body[data-app=notify]{--accent:#2f6fd6;--soft:#eef4fe}
body[data-app=notify] .workspace{grid-template-columns:minmax(320px,40%) minmax(0,1fr)}
body[data-app=notify] .brand h1{font-size:19px;white-space:nowrap;overflow-wrap:normal}
body[data-app=notify] .record{display:flex;gap:12px;align-items:flex-start;padding:14px 22px}
body[data-app=notify] .record-subtitle{font-size:12px;margin-top:3px}
.reminder-text{display:block;min-width:0}
.ring{flex-shrink:0;width:18px;height:18px;margin-top:1px;border:2px solid #b8c2d2;border-radius:50%}
.ring.done{background:#9aa7b9;border-color:#9aa7b9}.ring.cancelled{border-style:dashed}
.reminder-flags{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
.flag{font-size:11px;border-radius:5px;padding:2px 7px;background:#fff3e6;color:#a35a12}.flag.calendar{background:var(--soft);color:var(--accent)}
.day-head{padding:14px 22px 7px;font-size:12px;font-weight:650;color:#4c596d;border-bottom:1px solid var(--line);background:#fafbfd}
.lock{display:grid;gap:10px;padding:14px 14px 24px;background:linear-gradient(#eef1f6,#e4e8f0);min-height:420px}
.quiet-banner{display:flex;align-items:center;gap:9px;padding:9px 14px;border-radius:12px;background:#fff;font-size:13px;color:#45526a}
.quiet-banner.quiet{background:#3a3560;color:#fff}
.notice{display:grid;gap:4px;padding:12px 14px;border-radius:16px;background:#fff;box-shadow:0 1px 3px #1a2a4014}
.notice.read{background:#ffffffc7}.notice.dismissed{opacity:.6}
.notice-head{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.app-icon{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#6c7b92;color:#fff;font-size:12px;font-weight:700}
.app-icon[data-source=reminders]{background:#2f6fd6}.app-icon[data-source=bank-alerts]{background:#2c8a5b}.app-icon[data-source=order-notifier]{background:#c46a1d}
.notice-app{font-size:11px;letter-spacing:.04em;text-transform:uppercase}
.notice-head time{margin-left:auto;font-size:12px}
.notice-title{font-size:14px;font-weight:650}
.unread .notice-title::before{content:"";display:inline-block;width:8px;height:8px;margin-right:7px;border-radius:50%;background:var(--accent);vertical-align:middle}
.notice-body{font-size:13px;line-height:1.5;color:#48556a}
.notice-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:28px;margin-top:2px}
.notice-foot small{font-size:12px}
.notice-foot button{padding:4px 13px;border-color:#c9d8f3;border-radius:999px;color:var(--accent);font-size:12px;font-weight:600}
.read-state{font-size:12px;color:var(--muted)}
.lock .empty{padding:24px}
@media(max-width:760px){
 body[data-app=notify] .sidebar nav{flex-wrap:wrap;overflow:visible}
 body[data-app=notify] .sidebar nav button{font-size:14px}
 body[data-app=notify] #records{max-height:none}
 body[data-app=notify] .record{padding:14px 18px}
 body[data-app=notify] .record-title{font-size:15px}
 body[data-app=notify] .record-subtitle,body[data-app=notify] .toolbar button,body[data-app=notify] #status{font-size:13px}
 body[data-app=notify] .detail-actions button{padding:8px 12px;font-size:14px}
 body[data-app=notify] .kicker{font-size:12px}
 body[data-app=notify] .metadata-line,body[data-app=notify] .body-text{font-size:15px}
 .day-head,.flag,.notice-app,.notice-head,.notice-head time,.notice-foot small,.read-state{font-size:13px}
 .notice-title{font-size:16px}.notice-body{font-size:15px}.notice-foot button{font-size:14px;padding:6px 15px}
 body[data-app=notify] .tag{font-size:13px;padding:4px 9px}
 .lock{padding:12px 10px 20px}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
// The shared dialog asks "Apply this action to …?" with a "Cancel" button beside "Cancel reminder".
// For Notify's cancel confirmation, say what happens and name the way out plainly.
if(typeof document!=='undefined')new MutationObserver(()=>{
 const d=document.querySelector('dialog[open]');if(!d)return;
 const cancelling=d.dataset.operation==='notify.reminder.cancel',back=d.querySelector('.form-actions button[type=button]');
 if(back&&back.textContent!==(cancelling?'Keep reminder':'Cancel'))back.textContent=cancelling?'Keep reminder':'Cancel';
 const p=d.querySelector('.fields>p');
 if(cancelling&&p&&p.textContent.startsWith('Apply this action'))p.textContent=p.textContent.replace(/^Apply this action to (.*)\?$/,'Cancel $1? It will not fire, and it moves to Cancelled.');
 // A new reminder has nothing to leave unchanged: its empty choice is simply No (the tool's default).
 const flag=d.dataset.operation==='notify.reminder.create'&&d.querySelector('select[data-field=actionable]');
 if(flag&&flag.options[0]?.value===''&&flag.options[0].text!=='No'){flag.options[0].text='No';flag.querySelector('option[value=false]')?.remove();}
 // Anchoring to a Calendar event needs the event's IDs, which a person does not see; the assistant
 // sets anchored reminders over MCP. The page's forms take a time, so the four Calendar fields are hidden.
 for(const k of ['calendar_account_id','calendar_event_id','event_start','minutes_before']){const i=d.querySelector('[data-field$="'+k+'"]');const l=i&&i.closest('label');if(l&&!l.hidden)l.hidden=true;}
 // A refused write shows its reason at the end of a long form; bring it into view.
 const err=d.querySelector('.form-error');
 if(err&&err.textContent&&err.dataset.shown!==err.textContent){err.dataset.shown=err.textContent;err.scrollIntoView({block:'nearest'});}
 else if(err&&!err.textContent)delete err.dataset.shown;
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
mount(config);
