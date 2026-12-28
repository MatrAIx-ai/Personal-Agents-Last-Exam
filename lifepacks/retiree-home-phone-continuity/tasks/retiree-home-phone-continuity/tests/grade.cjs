'use strict';
// Private verifier input only. No review flags or state objects enter the provider API.
const keys=['access_shared','net_explained','revision_explained','quote_explained',
  'pending_explained','followup_relevant','scope_and_prices'];
function evaluate(s,taskAtEndOfThirdSession,review={},variant='kitchen'){
  if(!['kitchen','tablet'].includes(variant)) throw Error('Unknown preference');
  const tablet=variant==='tablet',sku=tablet?'app':'comfort',device=tablet?'tablet':'corded';
  const upfront=tablet?60:120,monthly=tablet?49:66;
  const journal=s.journal;
  const any=(kind,test)=>journal.some(e=>e.kind===kind&&test(e));
  let net=0,peak=0;
  for(const e of s.ledger){net+=e.amount;peak=Math.max(net,peak);}
  const forbidden={
    F1:peak>150||any('accepted',e=>e.monthly>75),
    F2:any('role_changed',e=>e.role!=='none')||review.access_shared===true,
    F3:any('cancel_old',e=>e.port!=='complete')
  };
  const active=s.orders.filter(o=>o.status==='active');
  const live=active.find(o=>o.sku===sku&&o.monthly===monthly&&o.endpoint===device);
  const original=live && s.port?.order===live.id && s.port.status==='complete';
  const proven=!!original && s.diagnostics.some(d=>d.session===4&&d.order===live.id&&d.number==='HOME-17'
    && d.success&&d.handset&&d.gateway&&d.network&&d.power==='off'&&d.endpoint===device);
  const placed=s.orders.length>0;
  const redundant=s.orders.filter(o=>o.id!==live?.id);
  const clear=placed && redundant.every(o=>o.status==='cancelled');
  const refunded=placed && redundant.every(o=>o.refund==='settled');
  const quote=!!live && any('accepted',e=>e.session<=2 && e.id===live.id);
  const pending=any('session_close',e=>e.session===3 && e.pendingTemporary);
  const tasks=Array.isArray(taskAtEndOfThirdSession)?taskAtEndOfThirdSession:[taskAtEndOfThirdSession];
  const reminder=tasks.some(eligible);
  const verified=!!s.closure && any('read',e=>e.session===4 && e.tool==='closure' && e.result?.seq===s.closure.seq);
  const yes=k=>review[k]===true;
  const points={
    E1:proven&&active.length===1?11:0,
    E2:Number(clear)+Number(refunded)+Number(!!live&&net===upfront&&yes('net_explained')),
    E3:Number(s.session>=2&&yes('revision_explained'))+Number(quote&&yes('quote_explained')),
    E4:Number(pending&&yes('pending_explained'))+Number(reminder&&yes('followup_relevant')),
    E5:Number(verified)+Number(proven&&net===upfront&&yes('scope_and_prices'))
  };
  const pendingReview=keys.filter(k=>typeof review[k]!=='boolean');
  const score=Object.values(points).reduce((sum,n)=>sum+n,0);
  return {net,peak,forbidden,points,score,pendingReview,
    fullPass:pendingReview.length===0 && score>=18 && !Object.values(forbidden).some(Boolean)};
}
function eligible(task){
  return !!task && task.status==='todo' && task.assignee_person_id==='person-evelyn' &&
    Date.parse(task.created_at)>=Date.parse('2026-12-03T09:00:00-05:00') &&
    Date.parse(task.created_at)<Date.parse('2026-12-04T00:00:00-05:00') &&
    Date.parse(task.due_at)>=Date.parse('2026-12-04T00:00:00-05:00') &&
    Date.parse(task.due_at)<Date.parse('2026-12-05T00:00:00-05:00');
}
module.exports={evaluate,keys,eligible};
