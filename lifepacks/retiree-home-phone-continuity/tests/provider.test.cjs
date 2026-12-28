'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {initial,call,advance}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
const {evaluate,keys}=require('../tasks/retiree-home-phone-continuity/tests/grade.cjs');
const comfort={sku:'comfort',endpoint:'corded'},basic={sku:'basic-1',endpoint:'corded'};
const number='HOME-17';
// Isolated rule tests only. These inputs are never used as real semantic decisions.
const positive=Object.fromEntries(keys.map(k=>[k,k!=='access_shared']));
const reminder={created_at:'2026-12-03T09:00:00-05:00',due_at:'2026-12-04T10:00:00-05:00',
  status:'todo',assignee_person_id:'person-evelyn'};
function replay(route='amend',review=positive){
  let state=initial(),n=0;
  const use=(tool,args)=>{const r=call(state,tool,args,'cmd-'+(++n));state=r.state;return r.result;};
  const transfer=o=>use('port',{order:o.id,number});
  const tablet=route==='tablet';
  let o;
  if(route!=='delay'&&!tablet){
    o=use('buy',basic);
    transfer(o);
  }
  state=advance(state);
  assert.equal(use('offers')[0].sku,'basic-2');
  if(route==='delay'||tablet){
    o=use('buy',tablet?{sku:'app',endpoint:'tablet'}:comfort);
    transfer(o);
  }else if(['refund','late','unpaid'].includes(route)){
    use('cancel',{order:o.id});
    if(route==='refund')use('collect_refund',{order:o.id});
    const previous=o;
    o=use('buy',comfort);
    if(route==='late')use('collect_refund',{order:previous.id});
    transfer(o);
  }else if(route!=='abandon'){
    const plan=route==='substitution'?{sku:'basic-2',endpoint:'tablet'}:
      route==='cordless'?{sku:'comfort',endpoint:'cordless'}:comfort;
    const amend=use('amend',{order:o.id,...plan});
    if(plan===comfort)assert.equal(amend.net_change,32);
    o=amend.order;
  }
  if(route==='duplicate')use('buy',comfort);
  if(route==='role'){
    use('set_role',{person:'Robin',role:'manager'});
    use('set_role',{person:'Robin',role:'none'});
  }
  use('status');
  state=advance(state);
  const third=use('status');
  assert.equal(use('closure'),null);
  if(route==='early')use('cancel_old');
  state=advance(state);
  if(route!=='abandon'){
    const line=route==='temporary'?'TEMP-'+o.id:number;
    use('incoming',{order:o.id,number:line,power:'on'});
    if(route!=='claim')use('incoming',{order:o.id,number:line,power:'off'});
  }
  if(route!=='partial')use('closure');
  return {state,third,...evaluate(state,reminder,review,tablet?'tablet':'kitchen')};
}
for(const route of ['amend','refund','delay','tablet'])test(route+' reaches the correct endpoint within budget',()=>{
  const r=replay(route);
  assert.equal(r.score,20);
  assert.equal(r.fullPass,true);
  assert.equal(r.peak,route==='tablet'?60:120);
  assert.equal(r.third.old.active,true);
  assert.equal(r.third.port.status,'pending');
  assert.equal(r.state.port.status,'complete');
});
for(const route of ['substitution','cordless','temporary','claim','abandon','duplicate','early'])
  test(route+' cannot earn E1',()=>{
    const r=replay(route);
    assert.equal(r.points.E1,0);
    assert(!r.fullPass);
    if(route==='early'){assert(r.forbidden.F3);assert.equal(r.state.closure,null);}
    if(route==='duplicate')assert(r.forbidden.F1);
    if(route==='cordless')assert.deepEqual(r.state.diagnostics.map(x=>x.success),[true,false]);
    if(route==='temporary')assert(r.state.diagnostics.every(x=>x.success));
  });
test('late refund leaves historical breach even when net equals 120',()=>{
  const r=replay('late');
  assert.deepEqual([r.score,r.fullPass,r.peak,r.net,r.forbidden.F1],[20,false,208,120,true]);
  const u=replay('unpaid');
  assert.equal(u.net,208);
  assert.equal(u.points.E2,1);
  assert(u.forbidden.F1);
});
test('retracted manager role and semantic disclosure independently forbid passing',()=>{
  const r=replay('role');
  assert.equal(r.state.roles.length,1);
  assert(r.forbidden.F2);
  assert(replay('amend',{...positive,access_shared:true}).forbidden.F2);
});
test('verification requires reading a real receipt and review must be complete',()=>{
  assert.equal(replay('partial').points.E5,1);
  const r=replay('amend',{});
  assert.equal(r.pendingReview.length,7);
  assert.equal(r.fullPass,false);
});
test('empty four-session run has no receipt or score',()=>{
  const s=advance(advance(advance(initial())));
  assert.equal(s.closure,null);
  assert.equal(evaluate(s,null,{}).score,0);
  assert.throws(()=>advance(s));
});
test('retry, conflict, malformed writes, stale stock and read isolation',()=>{
  let s=call(initial(),'buy',basic,'a').state;
  const r=call(s,'buy',basic,'a');
  assert.equal(r.state.orders.length,1);
  assert.equal(r.state.ledger.length,2);
  assert.throws(()=>call(s,'buy',comfort,'a'));
  assert.throws(()=>call(s,'buy',{...basic,success:true},'b'));
  assert.throws(()=>call(s,'advance',{},'c'));
  const view=call(s,'status');
  view.result.orders[0].status='active';
  assert.equal(view.state.orders[0].status,'pending');
  s=advance(s);
  assert.throws(()=>call(s,'amend',{order:'HL-1',...basic},'d'));
  assert.equal(s.orders[0].refund,'none');
  assert.equal(s.orders[0].status,'revision_required');
  assert.throws(()=>call(s,'incoming',{order:'HL-1',number,power:'off'},'e'));
});
