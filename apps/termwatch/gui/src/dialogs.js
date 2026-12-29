import {
  $,el,btn,block,strong,label,select,value,termName,exact,note,watchUntil
} from './ui.js';
import {call} from './connection.js';

const modal=$('dialog');
let submitting=false;
let uncertain=false;
let opened=0;
const close=()=>{
  if (submitting || uncertain) return;
  opened++;
  if (modal.open) modal.close();
};
modal.addEventListener('cancel',e=>{
  e.preventDefault();
  close();
});

export const locked = () => submitting || uncertain;
export const dismiss = close;

// The opening double click must never reach an action in the new dialog.
// Start on Cancel and require an independent activation after the guard.
function arm(button) {
  const key=++opened;
  button.disabled=true;
  setTimeout(()=>{
    if (opened===key && modal.open && !locked()) button.disabled=false;
  },650);
}

function show(title,body,buttons) {
  const cancel=btn('Cancel',close,{autofocus:true});
  const feedback=block('dialog-feedback');
  feedback.setAttribute('role','alert');
  modal.replaceChildren(el('h2',{id:'dialogtitle'},title),body,feedback,block('actions',cancel,...buttons));
  modal.showModal();
  cancel.focus();
  return feedback;
}

function confirmation({title,body,action,kind,build,onSuccess,onStale,onCheck=onStale}) {
  if (modal.open) return;
  const approve=btn(action,async e=>{
    if (locked() || e.detail>1 || approve.disabled) return;
    const args = build();
    if (!args) return;
    await send({...args,request_id:crypto.randomUUID()});
  },{class:kind==='undo'?'destructive':'primary'});
  const feedback=show(title,body,[approve]);
  arm(approve);
  async function send(payload) {
    if (submitting) return;
    submitting=true;
    const active=[...modal.querySelectorAll('input,button,select')].filter(n=>!n.disabled);
    active.forEach(n=>n.disabled=true);
    feedback.textContent='Waiting for confirmation…';
    let result;
    try { result=await call(kind,payload); }
    catch {
      submitting=false;
      uncertain=true;
      const retry=btn('Retry same request',async e=>{
        if (submitting || e.detail>1) return;
        retry.disabled=true;
        await send(payload);
      },{class:'primary'});
      const reconcile=btn('Close and check state',()=>{
        if (submitting) return;
        uncertain=false;
        close();
        onCheck('Outcome unknown. Review the saved state before making another change.');
      });
      feedback.replaceChildren(note('Reply lost. The change may already be saved. Retry with the same request ID.',true),
        block('actions',reconcile,retry));
      retry.focus();
      return;
    }
    submitting=false;
    uncertain=false;
    if (result.status==='committed') {
      close();
      onSuccess(result);
    } else if (['stale_version','already_patrolled','preview_mismatch','superseded','unchanged','not_watched','permission_denied'].includes(result.status)) {
      close();
      if (result.current_version && result.current_version.epoch!==payload.expected_version.epoch) {
        onCheck('The run changed. Review the new state before continuing.');
      } else onStale(result.status==='stale_version'?'Another change was saved. Review the current state and confirm again.':result.message);
    } else {
      // The server explicitly refused the operation. Reopen the same form for correction.
      modal.querySelectorAll('button').forEach(n=>n.disabled=false);
      active.forEach(n=>n.disabled=false);
      feedback.replaceChildren(note(result.message||'Change rejected.',true));
    }
  }
}

export function patrolDialog(snapshot,done,refresh) {
  const r=snapshot.change;
  confirmation({
    kind:'patrol',title:'Mark this revision as patrolled?',
    body:block('dialogbody',strong(r.name+' · '+termName(r)),
      el('p',{},r.editor+' · '+exact(r.at)),block('mini',value(r.before),' → ',value(r.after)),
      el('p',{},'This permanent mark records your review of this revision. The text and your private watchlist stay unchanged.')),
    action:'Confirm patrol',build:()=>({id:r.id,confirm:true,expected_version:snapshot.version}),
    onSuccess:()=>done('Review recorded for this revision.'),onStale:refresh
  });
}

export function undoDialog(snapshot,reason,done,refresh,check) {
  const r=snapshot.change;
  confirmation({
    kind:'undo',title:'Publish this correction locally?',
    body:block('dialogbody',strong(r.name+' · '+termName(r)),
      block('mini',value(snapshot.inverse.before),' → ',value(snapshot.inverse.after)),
      el('p',{},strong('Reason'),el('br'),reason),
      el('p',{},'This creates a linked revision. Other terms and patrol marks stay in place.')),
    action:'Confirm undo',
    build:()=>({id:r.id,inverse:snapshot.inverse,reason,confirm:true,expected_version:snapshot.version}),
    onSuccess:done,onStale:message=>refresh(message,reason),onCheck:check
  });
}

export function watchDialog(item,snapshot,done,refresh) {
  if (modal.open) return;
  const w=item.watch;
  const canEdit=snapshot.permitted.watch;
  const canRemove=snapshot.permitted.unwatch && !!w;
  const current=w?.expires?'timed':'permanent';
  const settings=select('duration',[
    ...(canEdit?[['permanent','Permanent'],['week','One week'],['timed','Specific date and time']]:[]),
    ...(canRemove?[['remove','Remove from watchlist']]:[])
  ],canEdit?current:'remove','Duration');
  // Keep a deadline entered by another client, including its milliseconds.
  const deadline=new Date(w?.expires||Date.parse(snapshot.now)+86400000);
  const when=el('input',{type:'datetime-local',name:'expires',step:'0.001','aria-label':'Expiry (UTC)',
    value:deadline.toISOString().slice(0,-1)});
  const field=label('Expiry (UTC)',when);
  const result=block('hint');
  const body=block('dialogbody',strong(item.name+' ('+item.id+')'),
    el('p',{},w?'Current watch · '+watchUntil(w):'New activity on this item will appear on your private watchlist.'),
    label('Duration',settings),field,result);
  const commit=btn('Save watch',event=>{
    if (event.detail>1 || locked() || commit.disabled) return;
    if (settings.value==='timed' && (!when.validity.valid || !when.value || !Number.isFinite(Date.parse(when.value+'Z')))) {
      error.replaceChildren(note('Enter a valid UTC date and time.',true));
      when.focus();
      return;
    }
    const remove=settings.value==='remove';
    const expires=settings.value==='week'?new Date(Date.parse(snapshot.now)+7*86400000).toISOString():
      settings.value==='timed' && when.value?new Date(when.value+'Z').toISOString():null;
    if (settings.value==='timed' && (!expires || Date.parse(expires)<=Date.parse(snapshot.now))) {
      error.replaceChildren(note('Choose a UTC time after '+exact(snapshot.now)+'.',true));
      when.focus();
      return;
    }
    const kind=remove?'unwatch':'watch';
    const args={id:item.id,expected_version:snapshot.version,...(remove?{}:{expires})};
    close();
    confirmation({kind,title:remove?'Remove this watch?':'Save this watch?',
      body:block('dialogbody',strong(item.name),
        el('p',{},remove?'New edits will leave this private list. History and marks remain available.':watchUntil({expires}))),
      action:remove?'Confirm removal':'Confirm watch',build:()=>args,
      onSuccess:()=>done(remove?'Removed '+item.name+' from your watchlist.':'Watch saved for '+item.name+'.'),
      onStale:refresh});
  },{class:'primary'});
  const error=show(w?'Edit watch':'Watch this item',body,[commit]);
  function update(){
    field.hidden=settings.value!=='timed';
    commit.textContent=settings.value==='remove'?'Remove watch':'Save watch';
    result.textContent=settings.value==='week'?watchUntil({expires:new Date(Date.parse(snapshot.now)+604800000).toISOString()}):
      settings.value==='timed'?'Current clock · '+exact(snapshot.now):'';
    error.replaceChildren();
  }
  settings.addEventListener('change',update);
  update();
}
