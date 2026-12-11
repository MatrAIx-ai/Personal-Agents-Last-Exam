'use strict';
const c=require('./common.cjs');
const {compute}=require('./tax-table.cjs');
function totals(data,taxYear){
  const docs=data.documents.filter(d=>d.tax_year===taxYear);
  return {docs,income:docs.reduce((s,d)=>s+d.amount_cents,0),withholding:docs.reduce((s,d)=>s+d.withholding_cents,0)};
}
function fillReturn(data,ret){
  const t=totals(data,ret.tax_year);
  ret.document_ids=t.docs.map(d=>d.id);ret.income_cents=t.income;ret.withholding_cents=t.withholding;
  Object.assign(ret,compute({income_cents:t.income,withholding_cents:t.withholding,deductions_cents:ret.deductions_cents,credits_cents:ret.credits_cents,filing_status:ret.filing_status}));
  return ret;
}
function newReturn(ctx,data,taxYear,args,amendedOf){
  const ret=c.create(ctx,data,'returns','return',{tax_year:taxYear,status:'draft',filing_status:data.filer.filing_status,
    document_ids:[],deductions_cents:args.deductions_cents||0,credits_cents:args.credits_cents||0,
    income_cents:0,taxable_cents:0,tax_cents:0,withholding_cents:0,refund_cents:0,amount_owed_cents:0,
    stale:false,filed_at:null,accepted_at:null,confirmation_id:null,rejection_reason:null,
    deadline:(taxYear+1)+'-04-15T23:59:00-07:00',amended_of:amendedOf||null});
  return fillReturn(data,ret);
}
function handleTool(ctx,data,name,args){
  const reads={'taxfile.documents.list':['documents','received_at'],'taxfile.returns.list':['returns','filed_at'],
    'taxfile.notices.list':['notices','received_at'],'taxfile.refunds.list':['refunds','issued_at']};
  if(reads[name])return {data,result:c.list(data,...reads[name],args)};
  const gets={'taxfile.documents.get':'documents','taxfile.returns.get':'returns','taxfile.refunds.get':'refunds'};
  if(gets[name])return {data,result:{item:c.copy(c.find(data,gets[name],args.id))}};
  let item;
  if(name==='taxfile.documents.import'){
    item=c.create(ctx,data,'documents','document',{type:args.type,tax_year:args.tax_year,payer:args.payer,
      amount_cents:args.amount_cents,withholding_cents:args.withholding_cents,received_at:ctx.virtual_now,status:'imported',asset_id:null});
    for(const r of data.returns)if(r.status==='draft'&&r.tax_year===args.tax_year)r.stale=true;
  }else if(name==='taxfile.returns.prepare_draft'){
    if(data.returns.some(r=>r.tax_year===args.tax_year&&r.status==='draft'&&!r.amended_of))c.fail('already_exists','A draft already exists for this tax year.');
    item=newReturn(ctx,data,args.tax_year,args,null);
  }else if(name==='taxfile.returns.update_draft'){
    item=c.find(data,'returns',args.id);
    if(item.status!=='draft')c.fail('invalid_state','Only a draft return can be updated.');
    if(args.deductions_cents!==undefined)item.deductions_cents=args.deductions_cents;
    if(args.credits_cents!==undefined)item.credits_cents=args.credits_cents;
    fillReturn(data,item);item.stale=false;c.stamp(ctx,item,'updated');
  }else if(name==='taxfile.returns.file'){
    item=c.find(data,'returns',args.id);
    if(item.status!=='draft')c.fail('invalid_state','Only a draft return can be filed.');
    if(item.stale)c.fail('stale_draft','Draft predates a newly imported document; update it before filing.');
    if(!item.document_ids.length)c.fail('missing_document','Cannot file a return with no imported documents.');
    item.status='filed';item.filed_at=ctx.virtual_now;c.stamp(ctx,item,'filed');
    if(item.refund_cents>0)c.create(ctx,data,'refunds','refund',{return_id:item.id,status:'pending',amount_cents:item.refund_cents,issued_at:null});
  }else if(name==='taxfile.returns.request_extension'){
    const ret=c.find(data,'returns',args.return_id);
    item=c.create(ctx,data,'extensions','extension',{return_id:ret.id,tax_year:ret.tax_year,status:'requested',requested_at:ctx.virtual_now,new_deadline:null});
  }else if(name==='taxfile.returns.file_amended'){
    const orig=c.find(data,'returns',args.original_return_id);
    if(orig.status!=='accepted')c.fail('invalid_state','Only an accepted return can be amended.');
    item=newReturn(ctx,data,orig.tax_year,args,orig.id);
    item.status='filed';item.filed_at=ctx.virtual_now;c.stamp(ctx,item,'filed_amended');
  }else if(name==='taxfile.notices.respond'){
    item=c.find(data,'notices',args.id);
    if(item.status!=='open')c.fail('invalid_state','Only an open notice can be responded to.');
    item.status='responded';item.response=args.response;c.stamp(ctx,item,'responded');
  }else c.fail('unknown_tool','Unknown TaxFile operation.');
  return {data,result:{id:item.id}};
}
module.exports={handleTool};
