'use strict';
// Canonical App-owned record schemas. Shared Core contracts are generated separately.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const seed=read('schemas/seed.schema.json'),tools=read('tools.json');
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const arr=items=>({type:'array',items});const str={type:'string',maxLength:10000},id={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'},time={type:'string',format:'date-time'},num={type:'integer',minimum:0,maximum:100000000},rev={type:'integer',minimum:1};
const nullable=x=>({anyOf:[x,{type:'null'}]});
const configuration=tools.find(t=>t.name==='tableplan.draft.save').inputSchema.properties.configuration;
const packageDefinition=seed.properties.packages.items.properties.versions.items.properties.definition;
const terms=seed.properties.windows.items.properties.terms.items.properties.definition;
const version=tools.find(t=>!t.read_only).inputSchema.properties.expected_version;
const amount=obj({package_id:id,package_revision:rev,option_id:id,headcount:{type:'integer',minimum:4,maximum:40},...Object.fromEntries(['unit_price_cents','option_surcharge_cents','subtotal_cents','tax_rate_bps','tax_cents','delivery_fee_cents','total_cents'].map(k=>[k,num]))});
const fact=obj({id,source_id:id,source_url:{type:'string',pattern:'^https://'},observed_at:time,published_date:nullable({type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}),source_text_sha256:{type:'string',pattern:'^[a-f0-9]{64}$'},kind:{const:'real_public_fact'},claim:str,mapping:obj({fields:arr(str),relation:{const:'service_reference'},synthetic_difference:str})});
seed.properties.source_facts=arr(fact);if(!seed.required.includes('source_facts'))seed.required.push('source_facts');
const base={id,account_id:id,created_at:time};
const occasion=obj({...base,title:{type:'string',minLength:1,maxLength:200}});
const candidate=obj({...base,occasion_id:id,revisions:arr(obj({revision:rev,at:time,configuration}))});
const quote=obj({...base,occasion_id:id,candidate_id:id,candidate_revision:rev,order_id:nullable(id),order_revision:nullable(rev),booking_generation:num,configuration,package_revision:rev,terms_revision:rev,package_snapshot:packageDefinition,terms_snapshot:terms,amounts:amount,issued_at:time,expires_at:time});
const commitment=obj({revision:rev,at:time,quote_id:id,configuration,package_snapshot:packageDefinition,terms_snapshot:terms,amounts:amount});
const disclosure=obj({order_revision:rev,merchant_id:id,at:time,request_id:id,core_version:version,fields:configuration});
const fulfillmentProps={revision:rev,at:time,order_id:id,expected_order_revision:rev,expected_fulfillment_revision:num,kind:{enum:['status','eta']},status:{enum:['preparing','dispatched','delivered']},delivery_id:id,estimated_delivery_at:time,reason:str};
const fulfillment=obj(fulfillmentProps,['revision','at','order_id','expected_order_revision','expected_fulfillment_revision','kind']);
const order=obj({...base,occasion_id:id,status:{enum:['confirmed','preparing','dispatched','delivered','cancelled']},revisions:arr(commitment),disclosures:arr(disclosure),fulfillment_revision:num,fulfillment:arr(fulfillment),delivery:nullable(obj({id,at:time})),cancelled_at:time},[...Object.keys(base),'occasion_id','status','revisions','disclosures','fulfillment_revision','fulfillment','delivery']);
const invoice=obj({...base,issued_at:time,order_id:id,contents:obj({invoice_id:id,order_id:id,order_revision:rev,delivery_id:id,...amount.properties})});
const notice=obj({...base,kind:{enum:['catalog','terms','fulfillment','invoice']},subject_id:id,message:str,read:{type:'boolean'}});
for(const [key,schema] of Object.entries({occasions:occasion,candidates:candidate,quotes:quote,orders:order,invoices:invoice,notices:notice}))seed.properties[key]=arr(schema);
const orderView=obj({...order.properties,allowed_actions:arr({enum:['amend','cancel']}),denial_reason:nullable(str)},[...order.required,'allowed_actions','denial_reason']);
const candidateView=obj({...candidate.properties,quote_ids:arr(id)});
const occasionView=obj({...occasion.properties,status:{enum:['open','active_order','complete','rebookable']},candidates:arr(candidateView)});
const page=items=>({items:arr(items),next_offset:nullable(num),total:num});
const fields={
 'catalog.get':{source_facts:arr(fact),packages:arr(obj({id,revision:rev,at:time,definition:packageDefinition})),windows:arr(obj({...seed.properties.windows.items.properties,terms:seed.properties.windows.items.properties.terms.items,committed_meals:num,remaining_meals:num})),service_area:str,merchant_id:id,virtual_now:time},
 'occasions.list':page(occasionView),'orders.list':page(orderView),'orders.get':{order:orderView},'quotes.get':{quote,validity_reason:nullable(str)},'quotes.create':{quote,validity_reason:nullable(str)},'draft.save':{occasion_id:id,candidate_id:id,candidate_revision:rev},'orders.confirm':{order_id:id,order_revision:rev,total_cents:num},'orders.amend':{order_id:id,order_revision:rev,total_cents:num},'orders.cancel':{order_id:id,remaining_obligation_cents:num},'invoices.get':{invoice_status:{enum:['pending','issued']},invoice:nullable(invoice)},'notices.list':page(notice),'notices.read':{notice_id:id}
};
for(const t of tools)t.outputSchema=obj({status:{const:t.read_only?'ok':'committed'},app_id:{const:'tableplan'},version,...fields[t.name.slice('tableplan.'.length)]});
for(const [file,value] of [['schemas/seed.schema.json',seed],['tools.json',tools]]){
 const text=JSON.stringify(value,null,2)+'\n';if(process.argv.includes('--check')){if(fs.readFileSync(path.join(root,file),'utf8')!==text)throw Error('Business schema drift: '+file);}else fs.writeFileSync(path.join(root,file),text);
}
