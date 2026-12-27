'use strict';
// Generates schemas/seed.schema.json, schemas/events.schema.json and
// tools.json from one record definition, so the three cannot drift.
// Usage: node scripts/generate-schemas.cjs
const fs=require('node:fs'),path=require('node:path');
const appDir=path.resolve(__dirname,'..');
const id={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const idOrNull={anyOf:[id,{type:'null'}]};
const dt={type:'string',format:'date-time'};
const str={type:'string',maxLength:500};
const int={type:'integer'};
const envelope={account_id:id,created_at:dt,updated_at:dt,
  history:{type:'array',items:{type:'object',properties:{at:dt,action:{type:'string',minLength:1,maxLength:80}},required:['at','action'],additionalProperties:false}},
  provenance:{enum:['real','mixed','filled','synthetic']}};
function record(fields,required){
  return {type:'object',properties:{id,...envelope,...fields},required:['id',...required],additionalProperties:false};
}
const RECORDS={
  categories:record({name:str,slug:str,level:int,parent_id:idOrNull,listed_at:dt},
    ['name','slug','level','parent_id','listed_at','provenance']),
  products:record({name:str,category_id:id,subcategory:str,producer:str,price_cents:int,
    sale_price_cents:{anyOf:[int,{type:'null'}]},unit:str,stock:int,featured:{type:'boolean'},
    image:str,listed_at:dt},
    ['name','category_id','subcategory','producer','price_cents','sale_price_cents','unit','stock','featured','image','listed_at','provenance']),
  share_options:record({name:str,size:{enum:['small','medium','large']},price_cents:int,
    frequency:{enum:['weekly','biweekly']},season_weeks:int,items_per_box:str,listed_at:dt},
    ['name','size','price_cents','frequency','season_weeks','items_per_box','listed_at','provenance']),
  pickup_sites:record({name:str,day:str,cutoff:str,capacity:int,assigned_count:int,opened_at:dt},
    ['name','day','cutoff','capacity','assigned_count','opened_at']),
  households:record({name:str,person_id:idOrNull,pickup_site_id:id,
    dislikes:{type:'array',items:id},joined_at:dt},
    ['name','person_id','pickup_site_id','dislikes','joined_at']),
  shares:record({household_id:id,option_id:id,size:{enum:['small','medium','large']},
    status:{enum:['active','held','donated','cancelled','renewed']},subscribed_at:dt,pickup_site_id:id,
    agreement_asset_id:idOrNull,renews_share_id:idOrNull,frequency:{enum:['weekly','biweekly']},price_cents:int},
    ['household_id','option_id','size','status','subscribed_at','pickup_site_id']),
  boxes:record({share_id:id,pickup_date:{type:'string',pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'},cutoff_at:dt,
    status:{enum:['planned','customised','ready','collected','held','donated']},pickup_site_id:id,
    items:{type:'array',items:id},swap_fee_cents:int,short_items:{type:'array',items:id},ready_at:{anyOf:[dt,{type:'null'}]}},
    ['share_id','pickup_date','status','pickup_site_id','items']),
  addon_orders:record({household_id:id,product_id:id,box_id:idOrNull,ordered_at:dt,
    status:{enum:['ordered','fulfilled','cancelled']},quantity:int,price_cents:int,credit_applied_cents:int},
    ['household_id','product_id','ordered_at','status','quantity','price_cents']),
  credits:record({household_id:id,box_id:idOrNull,issued_at:dt,expires_at:dt,amount_cents:int,
    applied_cents:int,status:{enum:['issued','applied','expired']},reason:str,statement_asset_id:idOrNull},
    ['household_id','issued_at','expires_at','amount_cents','status','reason']),
  notifications:record({kind:str,target_id:id,resulting_status:str,
    delivery_status:{enum:['pending','delivered','undelivered']},message:{type:'object'}},
    ['kind','target_id','resulting_status','delivery_status','message']),
};
const seed={type:'object',properties:{
  account_id:id,owner_person_id:id,
  member:{type:'object',properties:{person_id:id,name:str,household_id:id,mail_account_id:id},
    required:['person_id','name','household_id','mail_account_id'],additionalProperties:false},
  farm:{type:'object',properties:{id,name:str,timezone:str,note:str},
    required:['id','name','timezone'],additionalProperties:false},
  ...Object.fromEntries(Object.entries(RECORDS).map(([k,v])=>[k,{type:'array',items:v}])),
},required:['account_id','owner_person_id','member','farm',...Object.keys(RECORDS)],additionalProperties:false};
function event(operation,payload,required){
  return {type:'object',properties:{event_id:id,at:dt,operation:{const:operation},
    payload:{type:'object',properties:payload,required,additionalProperties:false}},
    required:['event_id','at','operation','payload'],additionalProperties:false};
}
const events={anyOf:[
  event('harvestshare.box.ready',{box_id:id,share_id:id,pickup_site_id:id,ready_at:dt},['box_id','share_id','pickup_site_id','ready_at']),
  event('harvestshare.harvest.short',{box_id:id,short_items:{type:'array',items:id,minItems:1}},['box_id','short_items']),
  event('harvestshare.pickup.changed',{share_id:id,from_site_id:id,to_site_id:id},['share_id','from_site_id','to_site_id']),
]};
const version={type:'object',properties:{epoch:{type:'integer',minimum:1},revision:{type:'integer',minimum:0}},
  required:['epoch','revision'],additionalProperties:false};
const listInput=extra=>({type:'object',properties:{
  month:{type:'string',pattern:'^[0-9]{4}-[0-9]{2}$'},cursor:{type:'string',maxLength:50},
  limit:{type:'integer',minimum:1,maximum:100},...extra},required:[],additionalProperties:false});
const listOutput=recordSchema=>({type:'object',properties:{status:{const:'ok'},app_id:{const:'harvestshare'},
  version,items:{type:'array',items:recordSchema},next_cursor:{anyOf:[{type:'string'},{type:'null'}]},total:int},
  required:['status','app_id','version','items','next_cursor','total'],additionalProperties:false});
const writeInput=(props,required)=>({type:'object',properties:{
  expected_version:version,request_id:{type:'string',minLength:1,maxLength:100},...props},
  required:['expected_version','request_id',...required],additionalProperties:false});
const writeOutput={type:'object',properties:{status:{const:'committed'},app_id:{const:'harvestshare'},version,
  id,record_status:{type:'string'},share_id:id,items:{type:'array',items:id},
  swap_fee_cents:int,credit_applied_cents:int,amount_due_cents:int,from_site_id:id,to_site_id:id},
  required:['status','app_id','version','id'],additionalProperties:false};
const boxDetail={...RECORDS.boxes,properties:{...RECORDS.boxes.properties,cutoff_at:dt,
  share:RECORDS.shares,pickup_site:RECORDS.pickup_sites,
  item_details:{type:'array',items:RECORDS.products},items_total_cents:int},
  required:[...RECORDS.boxes.required,'cutoff_at','share','pickup_site','item_details','items_total_cents']};
function tool(name,description,readOnly,input,output){
  return {name,description,read_only:readOnly,scope:name,resource_target:'current account',inputSchema:input,outputSchema:output};
}
const tools=[
  tool('harvestshare.shares.list','List shares, optional household/status/month filter and cursor pagination.',true,
    listInput({household_id:id,status:str}),listOutput(RECORDS.shares)),
  tool('harvestshare.boxes.list','List boxes by pickup month, optional share/status filter and cursor pagination.',true,
    listInput({share_id:id,status:str}),listOutput(RECORDS.boxes)),
  tool('harvestshare.boxes.get','Get one box with its share, pickup site, cutoff and item details.',true,
    {type:'object',properties:{id},required:['id'],additionalProperties:false},
    {type:'object',properties:{status:{const:'ok'},app_id:{const:'harvestshare'},version,item:boxDetail},
     required:['status','app_id','version','item'],additionalProperties:false}),
  tool('harvestshare.pickup_sites.list','List pickup sites with day, cutoff, capacity and assigned count.',true,
    listInput({}),listOutput(RECORDS.pickup_sites)),
  tool('harvestshare.addons.list','List add-on catalogue products (dairy, eggs, meat, bakery, pantry, prepared), optional category filter.',true,
    listInput({category_id:id}),listOutput(RECORDS.products)),
  tool('harvestshare.credits.list','List harvest-shortfall credits, optional household/status/month filter.',true,
    listInput({household_id:id,status:str}),listOutput(RECORDS.credits)),
  tool('harvestshare.products.list','List catalogue products, optional category, featured flag and text query.',true,
    listInput({category_id:id,featured:{type:'boolean'},query:{type:'string',maxLength:100}}),listOutput(RECORDS.products)),
  tool('harvestshare.categories.list','List the store category taxonomy, optional level filter.',true,
    listInput({level:int}),listOutput(RECORDS.categories)),
  tool('harvestshare.share_options.list','List share sizes, prices and frequencies.',true,
    listInput({}),listOutput(RECORDS.share_options)),
  tool('harvestshare.addon_orders.list','List add-on orders, optional household/status/month filter.',true,
    listInput({household_id:id,status:str}),listOutput(RECORDS.addon_orders)),
  tool('harvestshare.households.get','Get one household with its pickup site and dislikes.',true,
    {type:'object',properties:{id},required:['id'],additionalProperties:false},
    {type:'object',properties:{status:{const:'ok'},app_id:{const:'harvestshare'},version,item:RECORDS.households},
     required:['status','app_id','version','item'],additionalProperties:false}),
  tool('harvestshare.shares.subscribe','Subscribe a household to a share option at a pickup site; renews_share_id marks a renewal and sends the renewal Mail.',false,
    writeInput({household_id:id,household_name:str,option_id:id,pickup_site_id:id,renews_share_id:id,
      dislikes:{type:'array',items:id}},['option_id','pickup_site_id']),writeOutput),
  tool('harvestshare.shares.update_size','Change an active or held share to another share option/size.',false,
    writeInput({id,option_id:id},['id','option_id']),writeOutput),
  tool('harvestshare.shares.hold','Place a vacation hold on the next (or named) box before its site cutoff; sends the hold-confirmed Mail once.',false,
    writeInput({id,box_id:id},['id']),writeOutput),
  tool('harvestshare.shares.donate','Donate the next (or named) box before its site cutoff.',false,
    writeInput({id,box_id:id},['id']),writeOutput),
  tool('harvestshare.shares.cancel','Cancel a share and release its pickup-site place.',false,
    writeInput({id},['id']),writeOutput),
  tool('harvestshare.boxes.swap','Swap one box item for an in-stock alternative before the cutoff; out-of-stock swaps are refused.',false,
    writeInput({box_id:id,remove_product_id:id,add_product_id:id},['box_id','remove_product_id','add_product_id']),writeOutput),
  tool('harvestshare.addons.order','Order an add-on product for a household/box, optionally applying issued credit first.',false,
    writeInput({household_id:id,product_id:id,box_id:id,quantity:{type:'integer',minimum:1,maximum:20},
      use_credit:{type:'boolean'}},['household_id','product_id']),writeOutput),
  tool('harvestshare.addons.cancel','Cancel an ordered add-on, restock it and reissue any applied credit.',false,
    writeInput({id},['id']),writeOutput),
  tool('harvestshare.pickup.change_site','Move a share to another pickup site before the cutoff; full sites are refused.',false,
    writeInput({share_id:id,to_site_id:id},['share_id','to_site_id']),writeOutput),
];
if(require.main===module){
  fs.writeFileSync(path.join(appDir,'schemas/seed.schema.json'),JSON.stringify(seed,null,2)+'\n');
  fs.writeFileSync(path.join(appDir,'schemas/events.schema.json'),JSON.stringify(events,null,2)+'\n');
  fs.writeFileSync(path.join(appDir,'tools.json'),JSON.stringify(tools,null,2)+'\n');
  console.log('wrote seed/events schemas and',tools.length,'tools');
}
module.exports={RECORDS,tools};
