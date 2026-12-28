import {
  el,btn,link,block,inline,strong,isolated,value,stamp,exact,heading,termName,
  mark,termsTable,shortName,note,label
} from './ui.js';
import {patrolDialog,undoDialog} from './dialogs.js';

function side(r,title,text,cls,meta,linkTo) {
  return el('section',{class:'side '+cls},
    block('side-title',strong(title),el('div',{},meta),el('div',{},linkTo)),
    el('h3',{},termName(r)),block('term',el('span',{'aria-hidden':'true'},cls==='old'?'−':'+'),
      block('termtext',value(text))));
}

function panels(snapshot,preview) {
  const r=snapshot.change;
  const from=preview?snapshot.inverse.before:r.before;
  const to=preview?snapshot.inverse.after:r.after;
  const prior=r.source?'Source parent '+r.source.parent:'Prior value of this term';
  const action=r.kind==='undo'?link('View the edit this undid','diff',{id:r.target}):isolated(r.editor);
  return block('compare',
    side(r,preview?'Current value':'Before this edit',from,'old',
      preview?shortName(r):prior,
      !preview && snapshot.previous?link('← Older edit','diff',{id:snapshot.previous}):null),
    side(r,preview?'After undo':'Revision as of '+stamp(r.at),to,'new',
      preview?'Proposed local change':action,
      !preview && snapshot.next?link('Newer edit →','diff',{id:snapshot.next}):null));
}

function patrolText(r) {
  return r.patrol ? inline('Patrolled by ',isolated(r.patrol.reviewer),' · ',exact(r.patrol.at)) :
    inline('This revision is still unreviewed.');
}

export function diffView(s,history,controls) {
  const {refresh,watch,done} = controls;
  const r=s.change;
  const latest=s.latest===r.id;
  const summary=block('revision-info',
    block('spread',inline(strong(shortName(r)),' · ',isolated(r.editor),' · ',exact(r.at)),mark(r)),
    block('byline',patrolText(r)));
  if (r.reason) summary.append(el('p',{},strong('Reason'),' · ',isolated(r.reason)));
  const review=block('actions');
  if (!r.patrol && s.permitted.patrol) {
    review.append(btn('Mark as patrolled',e=>{
      if (e.detail<=1) patrolDialog(s,done,refresh);
    },{class:'primary'}));
  }
  if (latest && s.permitted.undo) review.append(link('Preview undo','undo',{id:r.id},{class:'button'}));
  else if (!latest) review.append(link('View latest revision','diff',{id:s.latest},{class:'button'}));
  const content=el('section',{},
    heading(r.name+' ('+r.item+') · Difference between revisions',watch(history.item)),
    block('tabs',link('Recent changes','changes'),link('Current terms','history',{id:r.item,view:'terms'}),
      link('View history','history',{id:r.item}),btn('↻ Refresh',()=>refresh(),{class:'push plain','aria-label':'Refresh'})),
    el('details',{class:'disclosure'},el('summary',{},'Browse item history'),
      el('p',{},history.total+' selected edits. ',link('See all revisions','history',{id:r.item}))),
    panels(s,false),summary,review);
  if (!s.permitted.undo || !s.permitted.patrol) {
    const denied = ['patrol','undo'].filter(k=>!s.permitted[k]).join(' or ');
    content.append(note('This account cannot '+denied+' revisions.',true));
  }
  if (!latest) content.append(note('A later revision wrote this term. Undo is unavailable for this edit.',true));
  content.append(el('h2',{},'Current terms for '+r.name),
    el('p',{},'Only tracked terms appear below. Select a term to inspect its last change.'),termsTable(history.terms));
  return content;
}

// An undo draft belongs to this tab, this run and this revision. Do not put
// free text into the URL, the browser's history state or persistent storage.
const drafts=new Map();
let draftEpoch;
const cancelUndo=id=>link('Cancel','diff',{id},{class:'button',onclick:()=>drafts.delete(id)});

export function undoView(s,controls) {
  const {refresh,go}=controls;
  const r=s.change;
  if (s.version.epoch!==draftEpoch) {
    drafts.clear();
    draftEpoch=s.version.epoch;
  }
  const reason=el('input',{type:'text',name:'reason',required:true,maxlength:300,
    autocomplete:'off',placeholder:'Explain why you are undoing this change',value:drafts.get(r.id)??''});
  reason.addEventListener('input',()=>drafts.set(r.id,reason.value));
  const error=block('form-feedback');
  error.setAttribute('role','alert');
  const preview=btn('Review correction',e=>{
    if (e.detail>1) return;
    if (!reason.value.trim()) {
      error.replaceChildren(note('Enter a reason before continuing.',true));
      reason.focus();
      return;
    }
    error.replaceChildren();
    undoDialog(s,reason.value.trim(),result=>{
      drafts.delete(r.id);
      go('diff',{id:result.change.id},{message:'Correction saved as a new revision.',replace:true});
    },refresh,message=>go('diff',{id:r.id},{message,replace:true,bad:true}));
  },{class:'primary'});
  return el('section',{},heading('Undo change to '+r.name+' ('+r.item+')'),
    block('tabs',link('Original change','diff',{id:r.id}),link('View history','history',{id:r.item})),
    el('p',{},'Review the inverse for ',strong(termName(r)),'. This will add a revision. Other terms and patrol marks will stay in place.'),
    block('revision-info',strong(shortName(r)),' · ',isolated(r.editor),' · ',exact(r.at)),
    panels(s,true),label('Reason for undo',reason),error,
    block('actions',cancelUndo(r.id),preview));
}

export function stalePreview(id,message,reason,go) {
  return el('section',{},heading('Review required'),note(message,true),
    el('p',{},'Your reason is still here. Open a new preview before confirming the undo.'),
    label('Reason for undo',el('input',{type:'text',name:'reason',value:reason,readonly:true})),
    block('actions',cancelUndo(id),
      btn('Refresh preview',()=>go('undo',{id},{draft:reason}),{class:'primary'})));
}
