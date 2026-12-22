'use strict';
const {isDeepStrictEqual}=require('node:util');
const {plansAt,catalog,products,seedCatalogue}=require('./src/catalog.cjs');
const {sweep,find,iso,month,nextCycle,fail,stateOf,allocation,postUsage}=require('./src/billing.cjs');
const {changeTerms,commitChange}=require('./src/changes.cjs');

function validateSeed(ctx,d) {
  const account=ctx.binding.accounts.find(a=>a.app_id==='signaldesk' && a.account_id===d.account_id);
  if(!account || account.owner_person_id!==d.owner_person_id) fail('invalid_seed','Account is outside the identity binding.');
  if((d.role==='owner')!==(d.actor_id===d.owner_person_id)) fail('invalid_seed','Invalid actor role.');
  if(!d.lines.some(l=>l.person_id===d.actor_id) || d.lines.some(l=>!ctx.binding.people.some(p=>p.person_id===l.person_id))) fail('invalid_seed','Unbound line owner.');
  if(ctx.virtual_now && Date.parse(d.settled_at)>Date.parse(ctx.virtual_now)) fail('invalid_seed','Ledger settlement is ahead of the task clock.');
  if(d.catalogue){
    const stamps=Object.values(d.catalogue).flatMap(rows=>rows.map(row=>row.at)).sort();
    const last=stamps.at(-1);
    if(!last || Date.parse(last)>Date.parse(d.settled_at) || !isDeepStrictEqual(d.catalogue,seedCatalogue(last)))
      fail('invalid_seed','Catalogue must contain the complete published snapshots through its cutoff.');
  }
  if(d.accounts&&!isDeepStrictEqual(d.accounts,[{id:d.account_id,owner_person_id:d.owner_person_id}]))
    fail('invalid_seed','Account record does not match the bound household.');
  if(d.pass_products&&!isDeepStrictEqual(d.pass_products,products))
    fail('invalid_seed','Pass terms differ from the household product catalogue.');
  const plans=plansAt(d.settled_at,d.catalogue);
  find(plans,d.plan_id);
  if(d.pending) {
    find(plans,d.pending.plan_id);
    if(iso(d.pending.effective)!==nextCycle(d.settled_at)) fail('invalid_seed','Pending plan must begin at the next monthly boundary.');
  }
  for(const rows of [d.lines,d.usage,d.passes,d.charges,d.notices,d.previews,d.receipts]){
    if(new Set(rows.map(r=>r.id)).size!==rows.length) fail('invalid_seed','Duplicate record ID.');
  }
  for(const row of d.usage) {
    find(d.lines,row.line_id);
    if(Date.parse(row.occurred_at)>Date.parse(d.settled_at)) fail('invalid_seed','Usage exceeds settled history.');
    if((row.included_mb||0)+(row.pass_mb||0)+(row.uncovered_mb||0)>row.amount_mb) fail('invalid_seed','Usage allocation exceeds reported traffic.');
  }
  for(const pass of d.passes){
    find(d.lines,pass.line_id);
    const product=find(products,pass.product_id);
    if(!product.coverage.includes(pass.destination)||pass.remaining_mb>product.data_mb||Date.parse(pass.end)-Date.parse(pass.start)!==product.days*86400000) fail('invalid_seed','Invalid pass terms.');
    if(!pass.cancelled && d.passes.some(p=>p.id!==pass.id && !p.cancelled && p.line_id===pass.line_id && Date.parse(p.start)<Date.parse(pass.end) && Date.parse(pass.start)<Date.parse(p.end))) fail('invalid_seed','Pass intervals overlap.');
  }
}
function view(d,name,now,args){
  const plans=plansAt(now,d.catalogue);
  const owner=d.role==='owner';
  const lines=d.lines.filter(l=>owner||l.person_id===d.actor_id);
  const visible=r=>owner||lines.some(l=>l.id===r.line_id);
  switch(name){
    case 'account': return {scheduled_plan:owner?d.pending:null,account_id:d.account_id,role:d.role,cycle:month(now),next_cycle:nextCycle(now),plan_id:d.plan_id,shared_allowance_mb:find(plans,d.plan_id).domestic_mb,plan_name:find(plans,d.plan_id).name,lines:lines.map(l=>({...l,label:'••• ••• ••'+l.id.slice(-2),device:({'line-01':'Google Pixel 9','line-02':'Google Pixel 9 Pro','line-03':'Samsung Galaxy A16 5G'})[l.id]||'Personal phone',...allocation(d,now,l.id)})),usage:d.usage.filter(visible)};
    case 'catalog': return {...catalog(now,args.month,d.catalogue),effective:nextCycle(now)};
    case 'plan': return {active:find(plans,d.plan_id),pending:owner?d.pending:null,effective:nextCycle(now),preview:owner?d.previews.find(p=>p.terms.action.endsWith('_plan')):null};
    case 'passes': return {products:products.map(p=>({...p,simulation:true})),passes:d.passes.filter(visible).map(p=>({...p,status:stateOf(p,now),coverage:find(products,p.product_id).coverage})),preview:owner?d.previews.find(p=>p.terms.action.endsWith('_pass')):null};
    case 'statement': {
      const charges=d.charges.filter(visible).map(row=>({
        ...row,kind:row.line_id?'simulated_pass':'plan'
      }));
      const planTotals={}, passTotals={};
      for(const charge of charges){
        const cycle=month(charge.at);
        const totals=charge.kind==='plan'?planTotals:passTotals;
        totals[cycle]=(totals[cycle]||0)+charge.cents;
      }
      return {charges,monthly_totals_cents:planTotals,simulated_pass_totals_cents:passTotals,
        notices:d.notices.filter(visible),receipts:owner?d.receipts:[]};
    }
    default: fail('invalid_arguments','Unknown view.');
  }
}
function handleTool(ctx,data,name,args){
  const action=name.split('.')[1], now=iso(ctx.virtual_now);
  if(['account','catalog','plan','passes','statement'].includes(action)){
    const projected=structuredClone(data); sweep(projected,now);
    projected.notices=data.notices;
    return {data,result:{details:view(projected,action,now,args)}};
  }
  if(data.role!=='owner') fail('permission_denied','Only the account owner can change service.');
  sweep(data,now);
  const id='change-'+data.sequence++;
  // Only independent review work may carry an outstanding preview forward.
  // A clock advance, external event or stale client still invalidates its version.
  const current=args.expected_version;
  const following={epoch:current.epoch,revision:current.revision+1};
  function advanceOtherPreviews(){
    for(const p of data.previews){
      if(p.version.epoch===current.epoch && p.version.revision===current.revision)p.version={...following};
    }
  }
  if(action==='preview'){
    const terms=changeTerms(data,args,now);
    const group=terms.action.split('_').pop();
    data.previews=data.previews.filter(p=>!p.terms.action.endsWith('_'+group));
    advanceOtherPreviews();
    const preview={id,terms,version:following};
    data.previews.push(preview);
    return {data,result:{details:preview}};
  }
  const preview=find(data.previews,args.preview_id);
  if(action==='confirm' && (preview.version.epoch!==args.expected_version.epoch||preview.version.revision!==args.expected_version.revision))
    fail('stale_version','Review a new preview after an intervening update.');
  data.previews=data.previews.filter(p=>p.id!==preview.id);
  advanceOtherPreviews();
  if(action==='abandon') return {data,result:{details:{abandoned:preview.id}}};
  if(action!=='confirm') fail('invalid_arguments','Unknown operation.');
  const terms=changeTerms(data,preview.terms,now);
  const source=commitChange(data,terms,id,now);
  const receipt={id,source,at:now,terms};
  data.receipts.push(receipt);
  return {data,result:{details:receipt}};
}
function applyEvent(ctx,d,e){
  const now=iso(ctx.virtual_now),p=e.payload;
  sweep(d,now);
  if(e.operation==='signaldesk.post_usage') postUsage(d,p,now,e.event_id);
  else if(e.operation==='signaldesk.account_update'){
    if(p.actor_person_id!==d.owner_person_id) fail('permission_denied','Account owner required.');
    const input=p.action==='cancel_pending_plan_change'?{action:'cancel_plan',target_id:p.plan_change_id}:p;
    const terms=changeTerms(d,input,now);
    const id='change-'+d.sequence++;
    const source=commitChange(d,terms,id,now);
    d.receipts.push({id,source,terms,at:now});
  }else fail('invalid_event','Unknown carrier event.');
  return d;
}
module.exports={validateSeed,handleTool,applyEvent,records:require('./src/records.cjs').records,objects:d=>d.lines.map(l=>l.id),references:()=>[]};
