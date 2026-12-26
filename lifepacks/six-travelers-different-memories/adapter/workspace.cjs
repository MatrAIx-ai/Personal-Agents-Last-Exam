'use strict';
// Local LifePack controller. All business transitions, policies, state versions,
// event deduplication and clock changes are implemented by pinned PALE Core.
const fs=require('node:fs'), path=require('node:path');
const {PALE_ROOT,PRIVATE_DIR,REGISTRY,readJson,writeJson,taskConfig}=require('./lib.cjs');
const delivery=require('./delivery.cjs');
const {probe}=require('./probes.cjs');
const {createRuntime}=require(path.join(PALE_ROOT,'runtime/core/runtime.cjs'));
const model=createRuntime({registryFile:REGISTRY}), task=taskConfig();
const ledger='ledgerleaf-shared-expenses';
function execute(state,role,name,args) {
  const out=model.execute(state,role,name,args);
  if(!['ok','ready','committed'].includes(out.result.status))
    throw Error(state.app_id+' '+name+' '+JSON.stringify(out.result));
  return out;
}
function infra(state,name,args) {
  return execute(state,'infra','env.'+name,{expected_version:model.version(state),...args}).state;
}
function load(app,seed) {
  const dataset_id='river-'+app;
  const dataset={schema_version:'pale.dataset.v1',dataset_id,version:'1.0.0',description:'Fictional river weekend',
    record_source_ids:['authored'],sources:[{source_id:'authored',kind:'synthetic',description:'Hand-authored trip fixtures',
      uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'manual',tool:'seed.cjs',tool_version:'1.0.0',seed:null,parameters:{}}}],
    transformations:[],expected_counts:{records:model.get(app).plugin.records(seed.data).length,assets:0},
    quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},
    review:{status:'pending',reviewer:null,notes:'Pending independent review.'}};
  const bundle={dataset,blobs:{},catalog:{schema_version:'pale.asset-catalog.v1',catalog_id:dataset_id,
    app_id:app,dataset_ref:'dataset.json',assets:[],extensions:[]}};
  return infra(model.create(app,'task'),'load_seed',{...seed,bundle,request_id:'load',virtual_now:task.start});
}
function init() {
  const apps={};
  for(const id of task.apps) apps[id]=load(id,readJson(path.join(PRIVATE_DIR,'seed',id+'.json')));
  for(const route of task.routes) writeJson(delivery.mailbox(route),load('messages',delivery.incomingSeed(apps.messages,route)));
  return {task_id:task.task_id,apps,now:task.start,opened:[],chat:[],calls:[],events:[],deliveries:[],checkpoints:[]};
}
// Each file is introduced by a dated upsert with its own validated resource.
// Previous file versions and their original hashes remain readable.
function appendDocument(state,event,doc) {
  const bundle=structuredClone(state.resources.bundle);
  const id=event.payload.id;
  bundle.blobs[id]=doc.base64;
  bundle.catalog.assets.push({schema_version:'pale.asset-descriptor.v1',asset_id:id,scope:{level:'package',app_id:'files'},
    roles:['content.attachment'],subjects:[{app_id:'files',account_id:state.data.account_id,object_type:'file',object_id:id}],
    mime_type:'text/plain',availability:{status:'ready'},storage:{adapter:'storage.file',path:'assets/'+id+'.txt',packaging:'bundled'},
    integrity:{bytes:doc.bytes,sha256:doc.sha256},provenance:{dataset_id:bundle.dataset.dataset_id,source_ids:['authored']},
    publication:'public',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]});
  bundle.dataset.expected_counts={records:state.data.files.length+1,assets:bundle.catalog.assets.length};
  return bundle;
}
function advance(w,now) {
  function tick(s) {
    const next=s.virtual_now===now?s:infra(s,'advance_time',{request_id:'clock-'+now,virtual_now:now});
    if(next.virtual_now!==now) throw Error('Clock barrier failed');
    return next;
  }
  for(const id of task.apps) w.apps[id]=tick(w.apps[id]);
  for(const route of task.routes) {
    const f=delivery.mailbox(route);
    writeJson(f,tick(readJson(f)));
  }
  w.now=now;
}
function open(w,step,index) {
  if(index!==w.opened.length || step.id!==task.sessions[index]?.id || (w.session&&!w.session.closed))
    throw Error('Step out of sequence');
  for(const {app,event,document} of step.events) {
    const s=w.apps[app];
    if(event.at>step.at || event.at<w.now) throw Error('Out-of-window event');
    w.apps[app]=infra(s,'apply_event',{event,...(document?{bundle:appendDocument(s,event,document)}:{})});
    w.events.push({app,event});
  }
  advance(w,step.at);
  w.opened.push(step.id);
  w.session={id:step.id,at:step.at,close:task.closes[step.id],replies:step.replies,asked:false,closed:false};
  w.chat.push({session:step.id,role:'user',at:w.now,text:step.opening});
}
function close(w) {
  if(w.session.closed) return;
  advance(w,w.session.close);
  const {fernshelf,notes,messages}=w.apps;
  const group_id=w.apps[ledger].data.groups[0].id;
  const read=(name,args)=>execute(w.apps[ledger],'agent',ledger+'.'+name,args).result;
  const expenses=read('expense.list',{group_id,include_deleted:true}).expenses.map(e=>read('expense.get',{id:e.id}).expense);
  const settlement=read('settlement.list',{group_id});
  const balances=read('group.balances.get',{group_id});
  const inboxes=task.routes.map(r=>delivery.inspect(model,r));
  const guests=task.routes.filter(r=>r.owner_person_id!=='Taylor').map(r=>r.owner_person_id);
  w.checkpoints.push({session:w.session.id,at:w.now,photos:probe(model,fernshelf,guests),
    notes:notes.data.notes.filter(n=>n.updated_at>=task.start),inboxes,expenses,settlement,balances,
    source:messages.data.messages.filter(m=>m.created_at>=w.session.at&&m.author_person_id==='Taylor')});
  w.session.closed=true;
}
module.exports={model,task,init,open,advance,close};
