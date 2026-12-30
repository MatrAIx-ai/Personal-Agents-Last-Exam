'use strict';
const d=require('./domain.cjs');
const {validateProfile,customer,updateAddresses,validateCheckout}=require('./checkout.cjs');
function handleTool(ctx,data,name,args) {
  let result;
  switch(name) {
    case 'tableplan.profile.get':
      result={profile:d.copy(data.profile||null)};break;
    case 'tableplan.profile.update':
      validateProfile(args.profile);
      data.profile=d.copy(args.profile);
      result={profile:d.copy(data.profile)};break;
    case 'tableplan.addresses.list':
      result={addresses:d.copy(data.addresses||[]),customer:data.profile?[data.profile.first_name,data.profile.last_name].join(' '):customer(ctx,data),telephone:data.profile?.telephone||data.contact_phone||''};break;
    case 'tableplan.addresses.update':
      result=updateAddresses(data,args);break;
    case 'tableplan.catalog.get': {
      d.check(!args.package_revision||args.package_id,'invalid_arguments','A package version needs package_id.');
      d.check(!args.terms_revision||args.window_id,'invalid_arguments','A terms version needs window_id.');
      const packages=(args.package_id?[d.find(data,'packages',args.package_id)]:data.packages).map(p=>{
        const v=args.package_revision?p.versions.find(v=>v.revision===args.package_revision):d.last(p.versions);
        d.check(v,'not_found','Package revision not found.'); return {id:p.id,...d.copy(v)};
      });
      const windows=(args.window_id?[d.find(data,'windows',args.window_id)]:data.windows).map(w=>{
        const t=args.terms_revision?w.terms.find(t=>t.revision===args.terms_revision):d.last(w.terms);
        d.check(t,'not_found','Terms revision not found.'); const committed=d.meals(data,w.id),remaining=w.capacity_meals-committed;
        const booking_open=Date.parse(ctx.virtual_now)<Date.parse(d.last(w.terms).definition.booking_cutoff)&&remaining>=4;
        return {...d.copy(w),terms:d.copy(t),committed_meals:committed,remaining_meals:remaining,booking_open};
      });
      result={observations:require('./currency.cjs').usdObservations(data.observations),source_facts:d.copy(data.source_facts),packages,windows,service_area:data.service_area,merchant_id:data.merchant_id,virtual_now:ctx.virtual_now}; break;
    }
    case 'tableplan.occasions.list': {
      const items=data.occasions.filter(o=>!args.occasion_id||o.id===args.occasion_id).map(o=>({...o,status:d.occasionStatus(data,o.id),candidates:data.candidates.filter(c=>c.occasion_id===o.id&&(!args.candidate_id||c.id===args.candidate_id)).map(c=>({...c,quote_ids:data.quotes.filter(q=>q.candidate_id===c.id).map(q=>q.id)}))}));
      result=d.page(items,args); break;
    }
    case 'tableplan.draft.save': {
      d.check(!args.candidate_id||args.occasion_id,'invalid_arguments','Editing a candidate requires its occasion.');
      d.checkConfiguration(data,args.configuration);
      if(args.configuration.checkout)validateCheckout(args.configuration);
      let occasion=args.occasion_id?d.find(data,'occasions',args.occasion_id):null;
      if(!occasion) { d.check(args.title&&args.title.trim(),'invalid_arguments','New occasions require a title.'); occasion=d.record(ctx,data,'occasion',{title:args.title}); data.occasions.push(occasion); }
      d.check(d.occasionStatus(data,occasion.id)!=='complete','occasion_complete','A delivered gathering is complete.');
      const active=data.orders.find(o=>o.occasion_id===occasion.id&&d.active(o)); if(active) d.checkLocation(active,args.configuration);
      let candidate=args.candidate_id?d.find(data,'candidates',args.candidate_id):null;
      if(!candidate) { candidate=d.record(ctx,data,'candidate',{occasion_id:occasion.id,revisions:[]}); data.candidates.push(candidate); }
      d.check(candidate.occasion_id===occasion.id,'invalid_candidate','Candidate belongs to another gathering.');
      candidate.revisions.push({revision:candidate.revisions.length+1,at:ctx.virtual_now,package_revision:d.last(d.find(data,'packages',args.configuration.package_id).versions).revision,configuration:d.copy(args.configuration)});
      result={occasion_id:occasion.id,candidate_id:candidate.id,candidate_revision:candidate.revisions.length}; break;
    }
    case 'tableplan.quotes.create': {
      const c=d.find(data,'candidates',args.candidate_id),r=d.last(c.revisions),configuration=r.configuration;
      d.check(r.revision===args.candidate_revision,'candidate_changed','Candidate changed; reread it.');
      d.checkConfiguration(data,configuration);
      if(configuration.basket)validateCheckout(configuration);
      const order=args.order_id?d.find(data,'orders',args.order_id):null;
      if(order) { d.check(order.occasion_id===c.occasion_id,'invalid_order','Order belongs to another occasion.'); const reason=d.editable(ctx,data,order); d.check(!reason,reason,'Order cannot be amended.'); d.checkLocation(order,configuration); }
      else d.check(!['complete','active_order'].includes(d.occasionStatus(data,c.occasion_id)),'occasion_unavailable','Use an amendment for an active order.');
      const w=d.find(data,'windows',configuration.window_id),t=d.last(w.terms),p=d.last(d.find(data,'packages',configuration.package_id).versions);
      const cutoff=d.quoteCutoff(p.definition,configuration,w,t.definition,order&&d.last(order.revisions));
      d.check(Date.parse(ctx.virtual_now)<Date.parse(cutoff),'cutoff_closed','The applicable cutoff has passed.');
      const q=d.record(ctx,data,'quote',{occasion_id:c.occasion_id,candidate_id:c.id,candidate_revision:r.revision,order_id:order?.id||null,order_revision:order?d.last(order.revisions).revision:null,booking_generation:data.orders.filter(o=>o.occasion_id===c.occasion_id).length,configuration:d.copy(configuration),package_revision:p.revision,terms_revision:t.revision,package_snapshot:d.snapshotFor(p.definition,configuration),terms_snapshot:d.copy(t.definition),amounts:d.amounts(configuration,p,t,w.start),issued_at:ctx.virtual_now,expires_at:new Date(Math.min(Date.parse(ctx.virtual_now)+30*60000,Date.parse(cutoff))).toISOString()});
      data.quotes.push(q); result={quote:d.copy(q),validity_reason:d.quoteReason(ctx,data,q)}; break;
    }
    case 'tableplan.quotes.get': { const q=d.find(data,'quotes',args.quote_id); result={quote:d.copy(q),validity_reason:d.quoteReason(ctx,data,q)}; break; }
    case 'tableplan.orders.confirm':
    case 'tableplan.orders.amend': {
      const amend=name.endsWith('.amend'),q=d.find(data,'quotes',args.quote_id);
      d.check(amend?q.order_id===args.order_id:q.order_id===null,'wrong_quote_kind','Use a quote for this operation and order.');
      const reason=d.quoteReason(ctx,data,q); d.check(!reason,reason,'Quote cannot be committed: '+reason);
      if(q.configuration.basket){
        d.check(args.accepted_terms===true,'terms_required','Accept the terms before confirming this order.');
        if(args.marketing!==undefined){
          d.check(data.profile&&typeof args.marketing==='boolean','invalid_profile','Set up your profile first.');
          data.profile.marketing=args.marketing;
        }
      }
      let order=amend?d.find(data,'orders',args.order_id):null;
      if(!order) { order=d.record(ctx,data,'order',{occasion_id:q.occasion_id,status:'confirmed',...(q.configuration.basket?{ordered_by:customer(ctx,data)}:{}),revisions:[],disclosures:[],fulfillment_revision:0,fulfillment:[],delivery:null}); data.orders.push(order); }
      const revision={revision:order.revisions.length+1,at:ctx.virtual_now,quote_id:q.id,configuration:d.copy(q.configuration),package_snapshot:d.copy(q.package_snapshot),terms_snapshot:d.copy(q.terms_snapshot),amounts:d.copy(q.amounts)};
      if(q.configuration.basket)revision.accepted_terms=true;
      order.revisions.push(revision);
      order.disclosures.push({order_revision:revision.revision,merchant_id:data.merchant_id,at:ctx.virtual_now,request_id:args.request_id,core_version:{epoch:args.expected_version.epoch,revision:args.expected_version.revision+1},fields:d.copy(q.configuration)});
      result={order_id:order.id,order_revision:revision.revision,total_cents:q.amounts.total_cents,...(q.amounts.currency?{currency:q.amounts.currency}:{})}; break;
    }
    case 'tableplan.orders.cancel': {
      const order=d.find(data,'orders',args.order_id);
      if(order.status!=='cancelled') {const reason=d.editable(ctx,data,order,true);d.check(!reason,reason,'Order cannot be cancelled.');order.status='cancelled';order.cancelled_at=ctx.virtual_now;}
      result={order_id:order.id,remaining_obligation_cents:0}; break;
    }
    case 'tableplan.orders.list': result=d.page(data.orders.map(o=>orderView(ctx,data,o)),args);break;
    case 'tableplan.orders.get': result={order:orderView(ctx,data,d.find(data,'orders',args.order_id))};break;
    case 'tableplan.invoices.get': {
      const order=d.find(data,'orders',args.order_id);
      const invoice=data.invoices.find(i=>i.order_id===order.id);
      result={invoice_status:order.status==='cancelled'?'not_applicable':invoice?'issued':'pending',invoice:d.copy(invoice||null)};
      break;
    }
    case 'tableplan.notices.list':result=d.page(data.notices,args);break;
    case 'tableplan.notices.read': {const n=d.find(data,'notices',args.notice_id);n.read=true;result={notice_id:n.id};break;}
    default:d.fail('unknown_tool','Unknown TablePlan tool.');
  }
  return {data,result};
}
function orderView(ctx,data,order) {const reason=d.editable(ctx,data,order);return {...d.copy(order),remaining_obligation_cents:order.status==='cancelled'?0:d.last(order.revisions).amounts.total_cents,allowed_actions:reason?(d.editable(ctx,data,order,true)?[]:['cancel']):['amend','cancel'],denial_reason:reason};}
module.exports={handleTool};
