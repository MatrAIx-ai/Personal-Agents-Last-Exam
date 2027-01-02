'use strict';
/* Deterministic JSON assembly; no network or generated credential material. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.resolve(root,f),'utf8'));
const write=(f,x)=>fs.writeFileSync(path.resolve(root,f),JSON.stringify(x,null,2)+'\n');
const string=(minLength=1,maxLength=160)=>({type:'string',minLength,maxLength});
const int=(min,max)=>({type:'integer',minimum:min,maximum:max});
const shape=(properties={},required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const array=(items,maxItems=256)=>({type:'array',items,maxItems});
const nullable=x=>({anyOf:[x,{type:'null'}]});
const en=(...items)=>({enum:items});
const dt={type:'string',format:'date-time'},bool={type:'boolean'},id={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'};
const money=int(0,999999999),version=shape({epoch:int(1,2147483647),revision:int(0,2147483647)});
const extra={type:'object',additionalProperties:{anyOf:[string(0,160),int(0,100000000)]}};
const details=shape({address:string(0,140),summary:string(5,180),scope:string(15,1600),valuation_cents:money,extra},['address','summary','scope','valuation_cents']);
const pFields={first_name:string(1,50),last_name:string(1,50),phone:string(0,30),address1:string(0,100),address2:string(0,60),city:string(0,60),state:string(0,30),postal_code:string(0,15)};
const profile=shape({...pFields,email:{type:'string',maxLength:100,pattern:'^[^ @]+@[^ @]+\\.test$'}});
const appProps={id,number:string(3,40),service_id:id,status:en('draft','submitted','under_review','changes_requested','fee_due','issued','authorized','report_ready','guidance_ready','withdrawn','closed'),details:nullable(details),fee_cents:money,permit_number:nullable(string(1,40)),created_at:dt,updated_at:dt};
const artifact=shape({id,kind:en('authorization','report','guidance'),title:string(3,100),generated_at:dt,note:string(1,600)});
const history=array(shape({at:dt,label:string(1,90)}),100);
const attachment=shape({asset_id:id,filename:string(1,120),mime_type:en('application/pdf','image/png','image/jpeg','text/plain'),bytes:int(1,163840),sha256:{type:'string',pattern:'^[a-f0-9]{64}$'},created_at:dt});
const upload=shape({filename:string(1,120),mime_type:en('application/pdf','image/png','image/jpeg','text/plain'),base64:string(4,218456),sha256:{type:'string',pattern:'^[a-f0-9]{64}$'}});
const fileRead=shape({...upload.properties,media:{type:'object',additionalProperties:true}});
const application=shape({...appProps,claimed_at:dt,artifact,history,attachments:array(attachment,8)},Object.keys(appProps));
const applicationSeed=shape({...appProps,claimed_at:dt,claim_code:string(4,40),artifact,history,attachments:array(attachment,8)},Object.keys(appProps));
const slot=shape({id,start:dt,end:dt,open:bool});
const inspProps={id,application_id:id,slot_id:id,status:en('scheduled','cancelled'),at:dt};
const inspection=shape(inspProps);
const inspectionDetail=shape({...inspProps,slot});
const payment=shape({id,application_id:id,receipt:string(1,60),amount_cents:money,at:dt});
const message=shape({id,application_id:id,subject:string(1,100),body:string(1,800),sender:en('Permit desk','You'),at:dt,read:bool});
const session=shape({signed_in:bool,display_name:nullable(string(1,110))});
const pub=shape({id,number:string(1,80),type:string(1,100),application_type:nullable(string(1,100)),status:string(1,100),address:nullable(string(1,240)),postal_code:nullable(string(1,30)),valuation:nullable({type:'number'}),filed_at:nullable(string(1,60)),issued_at:nullable(string(1,60)),completed_at:nullable(string(1,60)),expires_at:nullable(string(1,60)),issued_as:nullable(string(1,250)),source:en('datasf_observed','datasf_legacy'),parcel:nullable(string(1,100)),reference:nullable(string(1,300)),scope_keywords:array(string(1,50),29)});
pub.properties.zoning=nullable(string(1,40));
pub.properties.year_built=nullable(string(4,4));
const xy={type:'array',items:{type:'number'},minItems:2,maxItems:2};
const geometry=shape({name:string(0,40),class:en('0','1','2','3','4','5','6'),lines:array(array(xy,1000),2)});
const loc=shape({id,address:string(1,240),postal_code:nullable(string(1,30)),record_count:int(1,50000)});
const extraField=shape({key:id,label:string(1,100),type:en('text','select','integer','date'),required:bool,hint:string(0,200),options:array(string(1,100),15),min:int(0,100000000),max:int(0,100000000)},['key','label','type','required','hint']);
// Public reference content is declarative text and hyperlinks only; no HTML or executable content.
const guidanceHref={type:'string',minLength:1,maxLength:400,pattern:'^(?:/(?!/)|https://)'};
const guidancePart={anyOf:[string(1,1000),shape({text:string(1,200),href:guidanceHref})]};
const guidanceParts=array(guidancePart,16);
const guidanceItem={anyOf:[string(1,1000),shape({parts:guidanceParts})]};
const guidanceBlock={oneOf:[
 shape({type:en('paragraph','contact'),parts:guidanceParts}),
 shape({type:{const:'notice'},tone:en('warning','danger'),paragraphs:array(guidanceParts,8)}),
 shape({type:{const:'bullets'},title:string(1,200),items:array(guidanceItem,32)}),
 shape({type:{const:'heading'},text:string(1,200)})
]};
const guidance=array(guidanceBlock,32);
const service=shape({id,title:string(1,160),summary:string(1,200),requirements:array(string(1,160),10),address:bool,inspection:bool,kind:en('permit','authorization','report','guidance'),reference:string(10,180),fields:array(extraField,20),guidance});
const dept=shape({id,title:string(1,160),summary:string(1,200),symbol:string(1,20),services:array(service,10),guidance});
const challenge=shape({purpose:en('verify','recovery'),digest:{type:'string',pattern:'^[a-f0-9]{64}$'},expires_at:dt});
const auth=shape({registered:bool,verified:bool,password_hash:string(0,64),salt:{type:'string',pattern:'^[a-f0-9]{32}$'},challenge:nullable(challenge)});
const seed=shape({account_id:id,signed_in:bool,profile,auth,applications:array(applicationSeed,64),inspection_slots:array(slot,64),inspections:array(inspection,96),payments:array(payment,64),messages:array(message,256)},['account_id','signed_in','profile','applications','inspection_slots','inspections','payments','messages']);
write('schemas/seed.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:'urn:pale:permitsf:seed:1',...seed});
const event=(op,payload)=>shape({event_id:string(1,100),at:dt,operation:{const:op},payload});
write('schemas/events.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:'urn:pale:permitsf:events:1',oneOf:[
 event('permitsf.review.decision',shape({application_id:id,outcome:en('under_review','changes_requested','fee_due','issued','authorized','report_ready','guidance_ready'),invoice_cents:money,note:string(1,600)},['application_id','outcome','note'])),
 event('permitsf.inspection.slot',shape({slot_id:id,open:bool}))
]});
const ops=[];
function tool(op,desc,readOnly,i,o,optionalIn=[],optionalOut=[]){
 const base=readOnly?{}:{expected_version:version,request_id:{type:'string',minLength:1,maxLength:128,pattern:'\\S'}};
 ops.push({name:'permitsf.'+op,description:desc,read_only:readOnly,scope:'permitsf.'+op,
 resource_target:op.startsWith('catalog.')||op.startsWith('records.')?'immutable offline public permit catalog':'bound run-local synthetic account',
 inputSchema:shape({...i,...base},[...Object.keys(i).filter(k=>!optionalIn.includes(k)),...Object.keys(base)]),
 outputSchema:shape({...o,status:{const:readOnly?'ok':'committed'},app_id:{const:'permitsf'},version},[...Object.keys(o).filter(k=>!optionalOut.includes(k)),'status','app_id','version'])});
}
tool('catalog.list','Browse five real PermitSF public department categories and thirteen service descriptions.',true,{}, {departments:array(dept,5),public_record_count:int(0,50000),legacy_record_count:int(0,50000),legacy_collection_time:dt,legacy_types:array(string(1,100),32),legacy_statuses:array(string(1,100),32),source_as_of:string(10,10),source_collected_at:dt,virtual_now:dt});
tool('records.search','Search the offline DataSF public record snapshot by record number, type, or address; use locations mode to group by address. The distinct legacy scope contains earlier actual DBI Building Permits, not pre-launch PermitSF records.',true,{query:string(0,120),mode:en('records','locations'),scope:en('observed','legacy'),page:int(1,50000),page_size:int(1,30),type:string(1,100),status:string(1,100),year:en('2025','2026'),location_id:id},
 {total:int(0,50000),page:int(1,50000),page_size:int(1,30),records:array(pub,30),locations:array(loc,30),scope:en('observed','legacy')},['mode','scope','page','page_size','type','status','year','location_id']);
tool('records.get','Retrieve a visible public PermitSF or legacy DBI record by namespaced source ID.',true,{id},{record:pub});
tool('records.map','Read the local support map for a currently visible, exactly located public permit record. Returns null when source geometry is absent.',true,{id},{address:nullable(string(1,240)),center:nullable(xy),streets:array(geometry,12000)});
tool('account.session','Read the run-local sign-in state. This is not an OpenGov login.',true,{}, {session,virtual_now:dt});
const localEmail={type:'string',maxLength:100,pattern:'^[^ @]+@[^ @]+\\.test$'},password=string(1,128),code={type:'string',pattern:'^[a-f0-9]{12}$'};
tool('account.sign_in','Sign into the bound synthetic local account with its fictional credentials. Never use a real OpenGov password.',false,{email:localEmail,password},{session});
tool('account.sign_up','Register the reserved synthetic account in this run. No network or real registration.',false,{email:localEmail,password,first_name:string(1,50),last_name:string(1,50)},{session,local_code:code});
tool('account.verify','Verify a pending synthetic registration using its local one-time code.',false,{code},{session});
tool('account.verification_resend','Issue a new verification code for the reserved unverified local account.',false,{email:localEmail},{session,local_code:code});
tool('account.recovery_start','Start local password recovery for the bound synthetic account.',false,{email:localEmail},{session,local_code:code});
tool('account.recovery_finish','Reset only the bound synthetic account password with the local one-time challenge.',false,{code,password},{session});
tool('account.sign_out','End the local view session without deleting any information.',false,{}, {session});
tool('account.workspace','Read the active local membership, applications, messages, payments and inspection summaries.',true,{}, {profile,applications:array(application,64),messages:array(message,256),payments:array(payment,64),inspections:array(inspectionDetail,96),virtual_now:dt});
tool('profile.update','Update the synthetic profile. The account ID and email are immutable.',false,{patch:shape(pFields,[])},{profile});
tool('application.get','Open one local application details and status.',true,{id},{application});
tool('application.files.list','List actual local files attached to one accessible application.',true,{id},{attachments:array(attachment,8)});
tool('application.files.add','Attach a real fictional document file to a draft in this account; never include real personal information.',false,{id,file:upload},{attachment,application});
tool('application.files.read','Read exact bytes of a document attached to this accessible application.',true,{id,asset_id:id},{file:fileRead});
tool('application.files.remove','Remove a draft document association, revoking its access.',false,{id,asset_id:id},{attachment,application});
tool('application.resume','Reopen an application returned by synthetic review for requested changes.',false,{id},{application});
tool('application.start','Create a new local draft for one PermitSF service; no real application is made.',false,{service_id:id},{application});
tool('application.update','Save required draft details, including a project address where applicable.',false,{id,details},{application});
tool('application.submit','Explicitly confirm submission to the local evaluation workspace only. It is not sent to the City.',false,{id,confirm:bool},{application});
tool('application.withdraw','Explicitly withdraw a local draft or active review before issuance.',false,{id,confirm:bool},{application});
tool('record.claim','Claim a synthetic scenario record using a provisioned number and matching code. Cannot claim a real government record.',false,{code:string(4,40),number:string(3,40)},{application},['number']);
tool('message.read','Mark one local message read.',false,{id},{message});
tool('message.reply','Store a reply in this local application thread; nothing is transmitted outside the App.',false,{application_id:id,subject:string(3,100),body:string(3,800)},{message});
tool('payment.record','Confirm and record the exact existing synthetic invoice amount. No card or money transfer.',false,{id,amount_cents:money,confirm:bool},{application,payment});
tool('inspection.availability','List valid available scenario slots for an eligible issued local permit using virtual time.',true,{id},{slots:array(slot,64)});
tool('inspection.schedule','Reserve an available synthetic inspection slot on an eligible issued local permit.',false,{id,slot_id:id},{inspection,slot});
tool('inspection.reschedule','Move an upcoming local inspection to a different available time atomically.',false,{id,slot_id:id},{inspection,slot});
tool('inspection.cancel','Explicitly release an upcoming local inspection slot.',false,{id,confirm:bool},{inspection});
write('tools.json',ops);
const app={schema_version:1,app_id:'permitsf',version:'0.1.0',core_api_version:'1.2.0',maintainer:{contact:'Xiao Cui (@2018cx)'},license:'MIT (code only; see imagery and PDDL data notices)',entrypoint:'plugin.cjs',service:'service.cjs',tools:'tools.json',schemas:{seed:'schemas/seed.schema.json',state:'schemas/state.schema.json',events:'schemas/events.schema.json'},fixtures:{seed:'fixtures/minimal.json',binding:'fixtures/binding.json',policies:'fixtures/policies.json'},dependencies:[],event_types:['permitsf.review.decision','permitsf.inspection.slot'],capabilities:{modes:['synthetic'],resources:true,ui:'local business Web Host',real_delivery:false},limitations:['Local sandbox transactions only. No genuine identity, City application, records claim, payment, message, or inspection is transmitted.','Public facts are frozen from DataSF; no live portal connectivity. Account workflow approximations awaiting product confirmation.'],resources:{catalog:'contribution/assets.catalog.json',directory:'gui/public/images'},dataset:'contribution/dataset.json',contribution:'contribution/contribution.json'};
write('app.json',app);
write('fixtures/policies.json',{scenario:{allow:ops.filter(t=>t.read_only).map(t=>t.name),constraints:{}},sandbox:{allow:ops.map(t=>t.name),constraints:{}}});
const con=read('scripts/templates/contribution.json');
con.app_id='permitsf';
con.interfaces.find(x=>x.interface_id==='agent-mcp').operations=ops.map(x=>({name:x.name,caller:'agent',effect:x.read_only?'read':'write'}));
con.asset_runtime.implemented_mime_types=['image/jpeg','image/png','application/pdf','text/plain'];
con.asset_runtime.implemented_storage_adapters=['storage.file','storage.inline'];
con.events.accepts=app.event_types.map(type=>({type,schema_ref:'schemas/events.schema.json',status:'implemented'}));
write('contribution/contribution.json',con);
const gui=read('scripts/templates/gui.json');
gui.surface_id='permitsf-web';gui.state_connection.app_ids=['permitsf'];
gui.routes=[
 ['home','/'],['department','/categories/1082'],['service','/categories/1082/record-types/6472'],['public-search','/search'],['public-record','/records/27710'],['public-location','/locations/27710'],['sign-in','/login'],['sign-up','/sign-up'],['verification','/verify'],['recovery','/forgot-password'],['password-reset','/reset-password'],['claim','/claimRecord'],['dashboard','/dashboard'],['applications','/dashboard/records'],['application','/dashboard/records/app-1'],['edit','/dashboard/records/app-3/edit'],['upload','/dashboard/records/app-3/documents'],['review','/dashboard/records/app-3/review'],['projects','/dashboard/projects'],['documents','/dashboard/docs'],['payments','/dashboard/payments'],['inspections','/dashboard/inspections'],['messages','/dashboard/messages'],['profile','/dashboard/profile']
].map(([route_id,path])=>({route_id,path,asset_bindings:[]}));
Object.assign(gui.extensions[0].data,{page:'gui/public/index.html',controller:'gui/app.js',style:'gui/style.css',root:'gui/public',spa:true});
delete gui.extensions[0].data.icon;
gui.renderer_ref='gui/app.js';
write('contribution/gui.json',gui);
// Public Body photos are static UI assets; canonical catalog additionally records their provenance with matching hashes.
const images=read('evidence/credits.json'),source=read('evidence/public-records.manifest.json'),dsid='permitsf-20261231-local';
const licensing=images.map((x,i)=>({source_id:'photo-'+i,kind:'collected',description:x.author+'; '+x.changes,uri:x.source_page,license:x.license,usage:'permitted',collection:x.collection,generation:null}));
const factsSource=read('evidence/location-facts-manifest.json');
const supplementalSources=Object.entries(factsSource.sources).map(([kind,source])=>({
 source_id:'datasf-location-'+kind,kind:'collected',description:source.title+'; safe selected public location facts, exact address/parcel join',uri:source.dataset,license:'PDDL-1.0',usage:'permitted',
 collection:{method:'Read-only selected-field source snapshot; no owner, applicant, unit or personal data. See location-facts-manifest.json.',collected_at:factsSource.collected_utc},generation:null}));
const src=[
 {source_id:'datasf',kind:'collected',description:'Official DataSF observed records; structured public fields only',uri:source.dataset,license:'PDDL-1.0',usage:'permitted',collection:{method:'Single selected-field snapshot from official Socrata API',collected_at:'2026-12-31T05:44:00Z'},generation:null},
 {source_id:'datasf-scope-tags',kind:'collected',description:'Technical whitelist terms derived from the separate DataSF description API; only derived labels ship, not source descriptions',uri:'https://data.sf.gov/Housing-and-Buildings/PermitSF-Permitting-Data/tyz3-vt28',license:'PDDL-1.0',usage:'permitted',collection:{method:'Public read-only API snapshot; private local raw text, deterministic technical whitelist extraction',collected_at:'2026-12-31T05:54:34Z'},generation:null},
 {source_id:'datasf-address-points',kind:'collected',description:'Official address point coordinates; exact normalized public base address matches only',uri:'https://data.sf.gov/d/3mea-di5p',license:'PDDL-1.0',usage:'permitted',collection:{method:'Paginated official DataSF API selected fields and coordinate exact join',collected_at:'2026-12-31T05:48:16Z'},generation:null},
 {source_id:'datasf-streets',kind:'collected',description:'Active street centerline geometry used for the offline detail map',uri:'https://data.sf.gov/d/3psu-pn9h',license:'PDDL-1.0',usage:'permitted',collection:{method:'Official DataSF API acquisition; retain named street shapes and rounded coordinates',collected_at:'2026-12-31T05:48:16Z'},generation:null},
 {source_id:'datasf-legacy',kind:'collected',description:'Actual historical DBI Building Permits source rows, distinct from modern PermitSF',uri:'https://data.sf.gov/Housing-and-Buildings/Building-Permits/i98e-djp9',license:'PDDL-1.0',usage:'permitted',collection:{method:'Full public selected-field query, January 2025 through January 2026',collected_at:require('../legacy.cjs').manifest.collected_at_utc},generation:null},
 {source_id:'synthetic-account',kind:'synthetic',description:'Fictional account, local transactions and inspection times',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'manual',tool:'PALE fixture authoring',tool_version:'1.0.0',seed:null,parameters:{}}},
 ...supplementalSources,
 ...licensing,
 ...read('evidence/shoreline-map-provenance.json').dataset_sources
];
const assets=images.map((x,i)=>{
 const file='gui/public/images/'+x.file,b=fs.readFileSync(path.resolve(root,file)),sha=crypto.createHash('sha256').update(b).digest('hex');
 if(sha!==x.delivered_sha256)throw Error('Asset hash differs for '+file);
 return {schema_version:'pale.asset-descriptor.v1',asset_id:'photo-'+x.file.split('.')[0],scope:{level:'package',app_id:'permitsf'},roles:['ui.reference'],subjects:[],mime_type:'image/jpeg',availability:{status:'ready'},storage:{adapter:'storage.file',path:file,packaging:'bundled'},integrity:{bytes:b.length,sha256:sha},provenance:{dataset_id:dsid,source_ids:[licensing[i].source_id]},publication:'public',access:{audience:['reviewer'],rule:'app_surface'},presentation:{alt_text:x.file.split('.')[0]+' reference photograph'},media:{image:{width:x.size[0],height:x.size[1]}},extensions:[]};
});
const counts=require('../plugin.cjs').records(read('fixtures/minimal.json')).length;
write('contribution/dataset.json',{schema_version:'pale.dataset.v1',dataset_id:dsid,version:'0.1.0',description:'Real PermitSF and legacy DBI public permit data; separately synthetic local account operations.',record_source_ids:['datasf','datasf-scope-tags','datasf-address-points','datasf-streets','datasf-legacy','synthetic-account',...supplementalSources.map(s=>s.source_id)],sources:src,transformations:['Preserve public structured fields, non-identifying work-scope tags, and remove raw descriptions and private fields; never copy a private account or credentials.','Actual legacy DBI records fill earlier months and are separately labelled.','Department photographs are licensed semantic alternatives that do not depict actual PermitSF permit applications.'],expected_counts:{records:counts,assets:assets.length},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Private local prototype; human scope, layout, and sources approval not granted.'}});
write('contribution/assets.catalog.json',{schema_version:'pale.asset-catalog.v1',catalog_id:'permitsf-photos',app_id:'permitsf',dataset_ref:'dataset.json',assets,extensions:[]});
write('tests/cases.json',{read:{name:'permitsf.records.search',args:{query:'reroofing'}}});
