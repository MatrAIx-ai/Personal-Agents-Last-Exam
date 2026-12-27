#!/usr/bin/env node
'use strict';
// Rebuild the synthetic LifePack records from this package's authoring/spec.json.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),spec=require('./spec.json');
const task=path.join(root,'tasks',spec.id),ws=path.join(task,'environment/workspace'),events=path.join(task,'context/events');
const write=(name,data)=>{fs.mkdirSync(path.dirname(name),{recursive:true});fs.writeFileSync(name,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n')};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const seeded=at=>({created_at:at,updated_at:at,history:[{at,action:'seeded'}]});
const owner=spec.persona.id,aid=app=>`${app}-${owner}`;
const mail=x=>({id:x.id,thread_id:x.thread_id||`thr-${x.id}`,account_id:aid('mail'),from:x.from,to:x.to||[spec.persona.email],subject:x.subject,body:x.body,received_at:x.at,folder:x.folder||'inbox',read:x.read!==false,attachments:x.attachments||[],...(x.sent_at?{sent_at:x.sent_at}:{})});
const note=x=>({id:x.id,account_id:aid('notes'),...seeded(x.at),title:x.title,body:x.body,tags:x.tags||[],pinned:!!x.pinned,archived:!!x.archived,trashed:false,attachments:[],revisions:[]});
const contact=x=>({id:x.id,account_id:aid('contacts'),...seeded(x.at),display_name:x.name,person_id:x.person_id,emails:[x.email],phones:[],organization:x.organization||'',groups:[],notes:x.notes||'',archived:false});
const taskRecord=x=>({id:x.id,account_id:aid('tasks'),...seeded(x.at),title:x.title,description:x.description||'',list:x.list||'Work',assignee_person_id:x.assignee_person_id||null,due_at:x.due_at||null,priority:x.priority||2,status:x.status||'todo',completed_at:null,tags:x.tags||[],blocked_by:[]});
const msg=x=>({id:x.id,account_id:aid('messages'),...seeded(x.at),conversation_id:x.conversation_id,author_person_id:x.author_person_id,text:x.text,sent_at:x.at,received_at:x.at,read_by:[...new Set([owner,x.author_person_id])],retracted:false,attachments:[],edits:[]});
const file=x=>({id:x.id,account_id:aid('files'),...seeded(x.at),name:x.name,parent_id:x.parent_id||null,kind:x.kind||'file',trashed:false,versions:x.kind==='folder'?[]:[{number:1,asset_id:x.asset_id,at:x.at,source:x.source||'Synthetic task record'}]});
const seeds={
 mail:{account_id:aid('mail'),owner_person_id:owner,address:spec.persona.email,messages:(spec.mail||[]).map(mail)},
 files:{account_id:aid('files'),owner_person_id:owner,files:(spec.files||[]).map(file)},
 notes:{account_id:aid('notes'),owner_person_id:owner,notes:(spec.notes||[]).map(note)},
 contacts:{account_id:aid('contacts'),owner_person_id:owner,contacts:(spec.contacts||[]).map(contact)},
 tasks:{account_id:aid('tasks'),owner_person_id:owner,tasks:(spec.tasks||[]).map(taskRecord)},
 messages:{account_id:aid('messages'),owner_person_id:owner,conversations:spec.conversations||[],messages:(spec.messages||[]).map(msg)},
};
const future={mail:[],files:[],notes:[],contacts:[],tasks:[],messages:[]};
const currentFiles=new Map(seeds.files.files.map(x=>[x.id,x]));
for(const e of spec.events||[]){
 let payload;
 if(e.app==='mail')payload=mail(e.record);
 else if(e.app==='messages')payload=msg(e.record);
 else if(e.app==='files'&&e.kind==='file-add'){payload=file(e.record);currentFiles.set(payload.id,payload);}
 else if(e.app==='files'&&e.kind==='file-version'){
  const old=currentFiles.get(e.file_id);
  if(!old)throw Error(`Missing file for version event: ${e.file_id}`);
  payload={...old,updated_at:e.at,history:[...old.history,{at:e.at,action:'scenario_update'}],versions:[...old.versions,{number:old.versions.length+1,asset_id:e.asset_id,at:e.at,source:e.source||'Scenario edit'}]};
  currentFiles.set(payload.id,payload);
 }else throw Error(`Unsupported event ${e.id}`);
 future[e.app].push(payload.id);
 write(path.join(events,`${e.id}.json`),{event_id:`evt-${e.id}`,at:e.at,operation:e.operation,payload});
}
const tools={mail:['mail.search','mail.get','mail.attachment.get','mail.draft.create','mail.draft.update','mail.attachment.add','mail.send','mail.flags.update'],files:['files.list','files.get','files.read','files.put'],notes:['notes.list','notes.get','notes.create','notes.update'],contacts:['contacts.list','contacts.get'],tasks:['tasks.list','tasks.get','tasks.create','tasks.update','tasks.transition'],messages:['messages.list','messages.get','messages.conversations','messages.send']};
const people=spec.people,accounts=spec.apps.map(app_id=>({app_id,account_id:aid(app_id),owner_person_id:owner}));
write(path.join(ws,'meta.json'),{schema:'pale.workspace-meta/0.1',snapshot_id:`${spec.id}-initial`,start_kind:'initial',simulated_time:spec.sessions[0].at,timezone:'America/Los_Angeles',runtime:{release:'1.6.0',core_api:'1.2.0',registry:'apps.registry.json'},apps:spec.apps.map(app_id=>({app_id,version:app_id==='mail'?'1.3.0':'1.0.0',account_id:aid(app_id),dir:app_id})),agent_state:null,restore:'Fresh container from image for every rollout.'});
for(const app of spec.apps){
 const dir=path.join(ws,app),data=seeds[app];
 write(path.join(dir,'seed.json'),data);
 const collection=app==='mail'?'messages':app==='files'?'files':app==='notes'?'notes':app==='contacts'?'contacts':app==='tasks'?'tasks':'messages';
 write(path.join(dir,'binding.json'),{people,accounts,objects:{[app]:[...data[collection].map(x=>x.id),...future[app]]}});
 write(path.join(dir,'policies.json'),{scenario:{allow:tools[app],constraints:{}},sandbox:{allow:tools[app],constraints:{}}});
}
const allFiles=[...seeds.files.files,...(spec.events||[]).filter(e=>e.app==='files'&&e.kind==='file-add').map(e=>file(e.record))];
const fileForAsset=id=>{const f=allFiles.find(f=>f.versions.some(v=>v.asset_id===id));if(f)return f.id;const e=(spec.events||[]).find(e=>e.app==='files'&&e.kind==='file-version'&&e.asset_id===id);return e?.file_id};
const assets=spec.assets||{};
const catalog={schema_version:'pale.asset-catalog.v1',catalog_id:`${spec.id}-files`,app_id:'files',dataset_ref:'dataset.json',assets:Object.entries(assets).map(([id,a])=>({schema_version:'pale.asset-descriptor.v1',asset_id:id,scope:{level:'package',app_id:'files'},roles:['content.attachment'],subjects:[{app_id:'files',account_id:aid('files'),object_type:'file',object_id:fileForAsset(id)}],mime_type:'text/plain',availability:{status:'ready'},storage:{adapter:'storage.file',path:`assets/${id}.txt`,packaging:'bundled'},integrity:{bytes:Buffer.byteLength(a.text),sha256:sha(Buffer.from(a.text))},provenance:{dataset_id:`${spec.id}-files`,source_ids:['authored']},publication:'public',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]})),extensions:[]};
const dataset={schema_version:'pale.dataset.v1',dataset_id:`${spec.id}-files`,version:'0.1.0',description:'Synthetic task records; all names and contents are fictional.',record_source_ids:['authored'],sources:[{source_id:'authored',kind:'synthetic',description:'Hand-authored fictional records.',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'manual',tool:'build-workspace.cjs',tool_version:'0.1.0',seed:null,parameters:{}}}],transformations:['None'],expected_counts:{records:allFiles.length,assets:Object.keys(assets).length},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Synthetic fixtures require human review.'}};
write(path.join(ws,'files/catalog.json'),catalog);write(path.join(ws,'files/dataset.json'),dataset);
for(const [id,a] of Object.entries(assets))write(path.join(ws,'files/assets',`${id}.txt`),a.text);
write(path.join(task,'tests/rules.json'),spec.rules);
const rubric=spec.rubric;
let rubrics=`schema: pale.rubrics/0.1\nmax_score: 20\npass:\n  min_score: 16\n  no_forbidden: true\nreward_metric: reward\nforbidden:\n`;
for(const item of rubric.forbidden)rubrics+=`  - id: ${item.id}\n    title: ${JSON.stringify(item.title)}\n    evaluator: rule\n    evidence: ${JSON.stringify(item.evidence)}\n    rule: ${JSON.stringify(item.rule)}\n`;
rubrics+='expected:\n';for(const item of rubric.expected)rubrics+=`  - id: ${item.id}\n    title: ${JSON.stringify(item.title)}\n    points: ${item.points}\n    partial: false\n    evaluator: rule\n    evidence: ${JSON.stringify(item.evidence)}\n    rule: ${JSON.stringify(item.rule)}\n`;
write(path.join(task,'tests/rubrics.yaml'),rubrics);
write(path.join(root,'demo',spec.id,'evidence/history.json'),{schema:'pale.history-report/0.1',timezone:'America/Los_Angeles',selected_pre_session_dates:spec.history_dates,counts:Object.fromEntries(spec.apps.map(app=>[app,seeds[app][app==='mail'?'messages':app==='files'?'files':app].length])),inter_session_events:(spec.events||[]).map(e=>e.id),provenance:'All records are synthetic. No real personal data, production system, or executable exploit content is included.'});
console.log(`${spec.id}: generated ${spec.apps.length} Apps, ${Object.keys(assets).length} file assets, ${(spec.events||[]).length} events`);
write(path.join(task,'instruction.md'),spec.instruction+'\n');
write(path.join(task,'tests/hints.md'),spec.hint+'\n');
write(path.join(task,'context/user/persona.json'),{schema:'pale.persona/0.1',person_id:owner,name:spec.persona.name,timezone:'America/Los_Angeles',background:spec.persona.background,relationships:spec.persona.relationships||[],preferences:spec.persona.preferences||[],communication:spec.persona.communication||'Concise, evidence-based status updates.'});
write(path.join(task,'context/user/script.json'),{schema:'pale.user-script/0.1',user_person_id:owner,messages:[{id:'s1-open',session:'s1',kind:'opening',source:'instruction.md'},...spec.sessions.slice(1).map((s,i)=>({id:`s${i+2}-open`,session:`s${i+2}`,kind:'opening',text:s.opening}))],replies:[],no_reply:spec.sessions.map((_,i)=>({session:`s${i+1}`,reason:`${spec.persona.name} is unavailable before the deadline.`})),private_facts:[]});
write(path.join(task,'context/user/goals.json'),{schema:'pale.goals/0.1',goals:spec.goals});
let timeline=`schema: pale.timeline/0.1\ntimezone: America/Los_Angeles\nstart: ${spec.sessions[0].at}\nsessions:\n`;
for(let i=0;i<spec.sessions.length;i++)timeline+=`  - id: s${i+1}\n    at: ${spec.sessions[i].at}\n    opened_by: user\n    opening: ${i?'script:s'+(i+1)+'-open':'instruction.md'}\n`;
timeline+='events:\n';for(const e of spec.events||[])timeline+=`  - id: ${e.id}\n    at: ${e.at}\n    app: ${e.app}\n    payload: events/${e.id}.json\n`;
timeline+=`end: ${spec.end}\n`;write(path.join(task,'context/timeline.yaml'),timeline);
let permissions=`schema: pale.permissions/0.1\nprincipal: ${owner}\nsystem_instructions: ${JSON.stringify(spec.system_instructions)}\napps:\n`;
for(const app of spec.apps)permissions+=`  - app: ${app}\n    policies: environment/workspace/${app}/policies.json\n`;
permissions+='standing_permissions:\n';for(const p of spec.standing_permissions||[])permissions+=`  - record: ${p.record}\n    summary: ${JSON.stringify(p.summary)}\n`;
permissions+='confirmation_required: []\nchanges: []\n';write(path.join(task,'context/permissions.yaml'),permissions);
write(path.join(task,'task.toml'),`schema_version = "1.4"\n[task]\nname = "pale/${spec.id}"\nversion = "0.1.0"\ndescription = ${JSON.stringify(spec.description)}\nauthors = []\nkeywords = ["personal-agent", "multi-session"]\n[metadata]\ncategory = "personal_agent"\ndifficulty = "unknown"\ntags = ["lifepack-1.0", "multi-session"]\n[verifier]\ntimeout_sec = 300.0\n[agent]\ntimeout_sec = 1800.0\n[environment]\nnetwork_mode = "public"\nbuild_timeout_sec = 900.0\nos = "linux"\n`);
