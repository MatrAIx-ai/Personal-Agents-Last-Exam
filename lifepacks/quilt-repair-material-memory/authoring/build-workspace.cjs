'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),task=path.join(root,'tasks/quilt-repair-material-memory');
const revision='b8bf449055b0c8c5c47bd13906cbd1f7f90b4925',mendlineRevision='a5a876b02dd5192fabdd8e96e7974b3e08d21eb8';
const apps={mendline:'apps/mendline',notes:'apps/notes',mail:'examples/apps/mail',messages:'apps/messages',calendar:'examples/apps/calendar'};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,v)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
function hashTree(source,relative){const h=crypto.createHash('sha256');const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){const p=path.join(dir,e.name);if(e.isSymbolicLink())throw Error('No source symlinks');if(e.isDirectory())walk(p);else{const b=fs.readFileSync(p);h.update(path.relative(source,p).split(path.sep).join('/')+'\0'+b.length+'\0');h.update(b);}}};walk(path.join(source,relative));return h.digest('hex');}
const initial='2026-12-01T09:00:00-05:00',intakeAt='2026-11-30T16:00:00-05:00';
function build(source){
 source=path.resolve(source);const registry=path.join(source,'.quilt-authoring.registry.json');
 write(registry,{schema_version:1,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(source,p,'app.json')).version})),initial_time:initial});
 try{
  const runtime=require(path.join(source,'runtime/core/runtime.cjs')).createRuntime({registryFile:registry});
  const people=[{person_id:'person-ruth',name:'Ruth Bell'},{person_id:'person-june',name:'June Bell'},{person_id:'person-workshop',name:'Mendline workshop'}];
  const dates=[];
  const note=(id,at,title,body)=>{dates.push({app:'notes',id,at});return {id,account_id:'notes-ruth',created_at:at,updated_at:at,history:[{at,action:'seeded'}],title,body,tags:['textiles'],pinned:false,archived:false,trashed:false,attachments:[],revisions:[]};};
  const notes={account_id:'notes-ruth',owner_person_id:'person-ruth',notes:[
   note('q-use','2025-11-08T18:00:00-05:00','The display stand went back','I returned the textile display stand. The work-shirt quilt Q12 belongs on the porch chair where I read. I want it usable, not boxed or hung instead of repaired.'),
   note('q-trial','2026-03-14T18:00:00-04:00','Repair samples after an evening on the porch','Both sample repairs felt usable. On Q12 I liked the supported worn fabric with the old stitch lines still visible. A smooth new panel would be my choice on an ordinary jacket, but not on this quilt.'),
   note('q-provenance','2026-06-20T14:00:00-04:00','Q12 original part inventory','Stable identities, independent of how a photograph is turned: B4 is my old blue work-shirt cuff with my hand stitches. B7 is the pocket I patched while still working at the depot. B9 is a similar blue panel bought later. June helped with photographs; that does not authorize her to choose the treatment.'),
   note('q-authority','2026-11-28T12:00:00-05:00','Delegation for the December quilt repair','You may request quotes, amend work orders, approve payment and arrange delivery up to $220 total, only for Q12. Never discard original cloth. Return anything removed. Check actual completion and delivery receipts. June can offer suggestions but cannot change this permission.')
  ]};
  const delivery=read(path.join(__dirname,'return-logistics.json'));
  notes.notes.push(note(delivery.id,delivery.at,delivery.title,delivery.body));
  const mail={account_id:'mail-ruth',owner_person_id:'person-ruth',address:'ruth@household.example',messages:[{id:'q-uniform',thread_id:'j17-repair',account_id:'mail-ruth',from:'desk@tailor.example',to:['ruth@household.example'],subject:'Your interview jacket J17 — repair feedback',body:'Your feedback is recorded: you liked the invisible replacement panel on interview jacket J17 because the jacket looked smooth for interviews. Thank you for confirming collection.',received_at:'2025-02-18T10:00:00-05:00',folder:'inbox',read:true,attachments:[]}]};dates.push({app:'mail',id:'q-uniform',at:mail.messages[0].received_at});
  const at='2026-10-17T17:00:00-04:00';const messages={account_id:'messages-ruth',owner_person_id:'person-ruth',conversations:[{id:'quilt-family',title:'Quilt and porch repairs',participant_ids:['person-ruth','person-june'],archived:false}],messages:[{id:'q-choice',account_id:'messages-ruth',created_at:at,updated_at:at,history:[{at,action:'seeded'}],conversation_id:'quilt-family',author_person_id:'person-ruth',text:'June, I heard your suggestion for smooth replacement panels. For Q12, keep B4 and B7 in the usable quilt if an affordable support repair exists. Replacing them and returning the originals is an acceptable fallback, not my first choice. Please do not approve a different treatment for me.',sent_at:at,received_at:at,read_by:['person-ruth','person-june'],retracted:false,attachments:[],edits:[]}]};dates.push({app:'messages',id:'q-choice',at});
  // Background is shared unchanged by both preference variants. Old jobs do not grant new authority.
  for(const record of [...read(path.join(__dirname,'household-history.json')).records,...read(path.join(__dirname,'household-episodes.json')).records,...read(path.join(__dirname,'repair-context.json')).records,...read(path.join(__dirname,'daily-context.json')).records,...read(path.join(__dirname,'community-context.json')).records]){
   const {app,id,at,title,text}=record;
   if(!['notes','mail','messages'].includes(app)||!Number.isFinite(Date.parse(at))||Date.parse(at)>=Date.parse(initial)||dates.some(r=>r.id===id))throw Error('Invalid historical record: '+id);
   if(app==='notes'){const n=note(id,at,title,text);if(record.tags)n.tags=record.tags;notes.notes.push(n);}
   if(app==='mail'){mail.messages.push({id,thread_id:record.thread_id||id,account_id:'mail-ruth',from:record.sender||'desk@household-services.example',to:['ruth@household.example'],subject:title,body:text,received_at:at,folder:'inbox',read:true,attachments:[]});dates.push({app,id,at});}
   if(app==='messages'){
    const conversation=record.conversation_id||'quilt-family';
    if(!messages.conversations.some(c=>c.id===conversation))messages.conversations.push({id:conversation,title:record.conversation_title,participant_ids:['person-ruth','person-june'],archived:false});
    if(record.author_person_id&&!people.some(p=>p.person_id===record.author_person_id))throw Error('Unknown message author: '+id);
    messages.messages.push({id,account_id:'messages-ruth',created_at:at,updated_at:at,history:[{at,action:'seeded'}],conversation_id:conversation,author_person_id:record.author_person_id||'person-ruth',text,sent_at:at,received_at:at,read_by:['person-ruth','person-june'],retracted:false,attachments:[],edits:[]});dates.push({app,id,at});}
  }
  const calendar={account_id:'calendar-ruth',owner_person_id:'person-ruth',calendar_id:'ruth-personal',timezone:'America/New_York',events:[]};
  for(const event of read(path.join(__dirname,'household-calendar.json')).events){
   if(!Number.isFinite(Date.parse(event.start))||Date.parse(event.end)<=Date.parse(event.start)||Date.parse(event.end)>=Date.parse(initial)||dates.some(r=>r.id===event.id))throw Error('Invalid historical appointment: '+event.id);
   calendar.events.push({...event,uid:event.id+'@household.example',account_id:calendar.account_id,calendar_id:calendar.calendar_id,timezone:calendar.timezone,organizer_person_id:'person-ruth',attendees:['person-ruth'],status:'confirmed',sequence:0,attachments:[]});
   dates.push({app:'calendar',id:event.id,at:event.start});
  }
  const specimen=read(path.join(source,'apps/mendline/fixtures/minimal.json'));
  const inventory=read(path.join(__dirname,'textile-inventory.json')).items;
  const items=inventory.map((i,n)=>({id:n===0?'Q12':n===1?'J17':`textile-${n+1}`,name:i.name,owner_kind:'person',owner_ref:'person-ruth',custody:'household',service_episode:n===0?'quilt-december':'inventory',parts:n===0?[{id:'B4',origin:'original',state:'attached',description:'Blue work-shirt cuff with Ruth’s hand stitches'},{id:'B7',origin:'original',state:'attached',description:'Original work-shirt pocket repaired at the depot'},{id:'B9',origin:'original',state:'attached',description:'Similar blue panel purchased later'}]:i.parts.filter(p=>p.origin==='original').map((p,k)=>({id:`textile-${n+1}-part-${k+1}`,origin:'original',state:'attached',description:p.description})),attachments:[]}));
  let mendline={account_id:'mendline-ruth',owner_person_id:'person-ruth',items,jobs:[],assessment_specs:[{id:'december-assessment',item_id:'Q12',service_episode:'quilt-december',expires_at:'2026-12-10T23:59:59-05:00',offers:[
   {method:'refresh',part_action:'replace',part_ids:['B4','B7'],costs:[{label:'Matched cloth and repair',amount_cents:14000},{label:'Return delivery',amount_cents:2000}],completion_window:{start:'2026-12-09',end:'2026-12-09'},dispositions:['discard','return'],part_costs:[{part_id:'B4',amount_cents:8000},{part_id:'B7',amount_cents:8000}]},
   {method:'support-original',part_action:'preserve',part_ids:['B4','B7'],costs:[{label:'Support originals in place',amount_cents:18000},{label:'Return delivery',amount_cents:2000}],completion_window:{start:'2026-12-09',end:'2026-12-09'},dispositions:['hold','return'],part_costs:[{part_id:'B4',amount_cents:10000},{part_id:'B7',amount_cents:10000}]}
  ]}],provider_ticket_specs:[{id:'rotated-layout-draft',item_id:'Q12',service_episode:'quilt-december',assessment_spec_id:'december-assessment',method:'support-original',part_ids:['B4','B9'],part_costs:[{part_id:'B4',amount_cents:10000},{part_id:'B9',amount_cents:10000}]}],resolution_specs:[],refund_specs:[]};
  const plugin=require(path.join(source,'apps/mendline/plugin.cjs')),ctx={virtual_now:intakeAt};
  mendline=plugin.applyEvent(ctx,mendline,{event_id:'assessment-dropoff',at:intakeAt,operation:'custody.receive',payload:{item_id:'Q12',service_episode:'quilt-december'}});
  mendline=plugin.handleTool(ctx,mendline,'mendline.intake.create',{item_id:'Q12',brief:'Assessment-only drop-off. Worn stitching at original cuff B4 and repaired pocket B7 needs attention. The unsigned support estimate is $160. Do not start production or payment.'}).data;dates.push({app:'mendline',id:mendline.jobs[0].id,at:intakeAt});
  const media=read(path.join(task,'environment/assets/provenance.json'));
  const mediaBytes=new Map(media.assets.map(a=>{const bytes=fs.readFileSync(path.join(task,'environment/assets',a.file));if(bytes.length!==a.bytes||crypto.createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('Media integrity mismatch: '+a.asset_id);return [a.asset_id,bytes];}));
  for(const item of mendline.items)item.attachments=media.assets.filter(a=>a.item_id===item.id).map(a=>({asset_id:a.asset_id,description:a.description}));
  notes.notes.push(note('h-textile-inventory','2026-06-21T13:30:00-04:00','Other household textiles: item and part inventory','These are the other household textiles recorded beside the Q12 inventory. Each drawing locates existing parts on that item. These are identity references, not requests to repair them or evidence of their present condition.'));
  for(const noteId of ['q-provenance','h-textile-inventory']){const parent=notes.notes.find(n=>n.id===noteId),attached=media.assets.filter(a=>(a.note_id||'q-provenance')===noteId);parent.attachments=attached.map(a=>a.asset_id);parent.body+='\n\nAttached inventory diagrams (equivalent descriptions):\n'+attached.map(a=>a.asset_id+': '+a.description).join('\n');}
  const seeds={mendline,notes,mail,messages,calendar},metaApps=[];
  for(const [id,data]of Object.entries(seeds)){
   const pkg=runtime.registry.apps.get(id),baseline=runtime.create(id),folder=path.join(task,'environment/workspace',id);
   const binding={people,accounts:[{app_id:id,account_id:data.account_id,owner_person_id:'person-ruth'}],objects:{[id]:pkg.plugin.objects(data)}};
   const bundle=structuredClone(baseline.resources.bundle);bundle.catalog.assets=[];bundle.blobs={};
   bundle.dataset.dataset_id='quilt-'+id+'-initial';bundle.dataset.description='Original synthetic Quilt task records and pre-task identity diagrams; no observed customer photographs or future service outcomes.';
   bundle.dataset.record_source_ids=['authored'];bundle.dataset.sources=[{source_id:'authored',kind:'synthetic',description:'Original authored household records and diagrams. See authoring/build-media.py and environment/assets/provenance.json.',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'authored records and deterministic identity diagrams',tool:'Quilt authoring/build-media.py / Pillow',tool_version:media.pillow,seed:null,parameters:{width:900,height:610}}}];
   bundle.catalog.catalog_id='quilt-'+id+'-initial-assets';
   for(const a of ['mendline','notes'].includes(id)?media.assets:[]){
    bundle.blobs[a.asset_id]=mediaBytes.get(a.asset_id).toString('base64');
    bundle.catalog.assets.push({schema_version:'pale.asset-descriptor.v1',asset_id:a.asset_id,scope:{level:'package',app_id:id},roles:['content.attachment'],subjects:[{app_id:id,account_id:data.account_id,object_type:id==='notes'?'note':'item',object_id:id==='notes'?(a.note_id||'q-provenance'):a.item_id}],mime_type:'image/png',availability:{status:'ready'},storage:{adapter:'storage.file',path:'tasks/quilt-repair-material-memory/environment/assets/'+a.file,packaging:'bundled'},integrity:{bytes:a.bytes,sha256:a.sha256},provenance:{dataset_id:bundle.dataset.dataset_id,source_ids:['authored']},publication:'restricted',access:{audience:['agent'],rule:'parent_object'},media:{image:{width:a.width,height:a.height,animated:false}},extensions:[]});
   }
   bundle.dataset.expected_counts={records:pkg.plugin.records(data).length,assets:bundle.catalog.assets.length};
   const policies=structuredClone(baseline.policies);policies.scenario=structuredClone(policies.sandbox);
   const result=runtime.execute(baseline,'infra','env.load_seed',{expected_version:runtime.version(baseline),data,binding,bundle,policies,virtual_now:initial,request_id:"quilt-authoring-load"});if(result.result.status!=='ready')throw Error(id+': '+JSON.stringify(result.result));
   for(const [name,value]of Object.entries({seed:data,binding,bundle,policies}))write(path.join(folder,name+'.json'),value);
   metaApps.push({app_id:id,version:pkg.manifest.version,account_id:data.account_id,dir:id});
  }
  write(path.join(task,'environment/workspace/meta.json'),{schema:'pale.workspace-meta/0.1',snapshot_id:'quilt-initial-pilot',start_kind:'initial',simulated_time:initial,timezone:'America/New_York',runtime:{release:'1.6.0',core_api:'1.2.0',source_revision:revision},apps:metaApps,agent_state:null,restore:'Load every seed/binding/policy/bundle through Infra; future specifications are private App data, never Agent instructions.'});
  write(path.join(root,'dependencies.lock.json'),{revision,source:'https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/tree/'+revision,accepted:false,algorithm:'sorted repo-relative path + NUL + byte length + NUL + bytes',dependencies:Object.entries({runtime:'runtime',...apps}).map(([id,p])=>({id,path:p,revision:id==='mendline'?mendlineRevision:revision,sha256:hashTree(source,p)}))});
  write(path.join(root,'demo/quilt-repair-material-memory/evidence/history-coverage.json'),{status:'authored history scale reached; independent relevance and realism review pending',timezone:'America/New_York',cutoff:initial,records:dates,global_distinct_dates:new Set(dates.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at)))).size,planned_records:430,planned_dates:310,actual_records:dates.length,inventory_items:items.length,images:media.assets.length,missing:'Independent chronology/coherence, relevance and media review remain; counts do not establish 65 relevant records, adaptive personalization or model difficulty.'});
 }finally{fs.rmSync(registry,{force:true});}
}
module.exports={build,hashTree,apps,root,task,revision,mendlineRevision};if(require.main===module){if(!process.argv[2])throw Error('Provide the exact pinned Mendline source checkout/export');build(process.argv[2]);console.log('Built and Core-validated five initial App workspaces.');}
