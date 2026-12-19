'use strict';
// Pilot harness around the public PALE runtime. It is NOT the official session runner (upstream #135).
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto');
const ROOT=process.env.PALE_ROOT||path.join(os.homedir(),'pale/upstream');
const {Client}=require(path.join(ROOT,'runtime/client.cjs'));
const APPS=['mail','calendar','messages','contacts','notes','tasks','files'];
const KEY={mail:'messages',calendar:'events',messages:'messages',contacts:'contacts',notes:'notes',tasks:'tasks',files:'files'};
const clone=structuredClone;
function textAsset(asset_id,text,object_id,account_id){
 const b=Buffer.from(text,'utf8');
 return {asset_id,object_id,account_id,b64:b.toString('base64'),bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')};
}
function descriptor(a,dataset_id){return {schema_version:'pale.asset-descriptor.v1',asset_id:a.asset_id,scope:{level:'package',app_id:'files'},roles:['content.attachment'],
 subjects:[a.object_id].flat().map(object_id=>({app_id:'files',account_id:a.account_id,object_type:'file',object_id})),mime_type:'text/plain',availability:{status:'ready'},
 storage:{adapter:'storage.file',path:`assets/${a.asset_id}.txt`,packaging:'bundled'},integrity:{bytes:a.bytes,sha256:a.sha256},
 provenance:{dataset_id,source_ids:['authored']},publication:'public',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]};}
// Agents should read text, not base64.
function readable(v){
 if(Array.isArray(v))return v.map(readable);
 if(v&&typeof v==='object'){
  if(typeof v.base64==='string'&&String(v.mime_type||'').startsWith('text/')){const {base64,sha256,...r}=v;return readable({...r,text:Buffer.from(base64,'base64').toString('utf8')});}
  const o={};for(const [k,x] of Object.entries(v)){if(k==='history'||k==='account_id'||k==='version')continue;o[k]=readable(x);}return o;
 }
 return v;
}
function assetList(snapshot){const b=(snapshot.resources&&snapshot.resources.bundle)||{catalog:{assets:[]},blobs:{}};
 return b.catalog.assets.map(d=>{const b64=(d.storage&&d.storage.inline_base64)||b.blobs[d.asset_id]||'';return {asset_id:d.asset_id,filename:require('node:path').basename((d.storage&&d.storage.path)||d.asset_id),mime_type:d.mime_type,text:String(d.mime_type||'').startsWith('text/')?Buffer.from(b64,'base64').toString('utf8'):''};});}
class World{
 // persist=true keeps App state on disk so a later process (the next Harbor step) can reopen it.
 constructor(run='pilot',stateDir,opts={}){this.run=run;this.persist=Boolean(opts.persist);this.stateDir=stateDir||fs.mkdtempSync(path.join(os.tmpdir(),'pale-world-'));this.infra={};this.agent={};this.schemas={};this.seq=0;this.log=[];this.now=null;this.prefix=opts.prefix||'';}
 metaPath(){return path.join(this.stateDir,'world-meta.json');}
 saveMeta(){if(this.persist)fs.writeFileSync(this.metaPath(),JSON.stringify({now:this.now,seq:this.seq}));}
 async open(opts={}){const reset=opts.reset!==false;const registry=path.join(ROOT,'apps.registry.json');fs.mkdirSync(this.stateDir,{recursive:true});
  if(!reset&&fs.existsSync(this.metaPath())){const m=JSON.parse(fs.readFileSync(this.metaPath(),'utf8'));this.now=m.now;this.seq=m.seq||0;}
  for(const app of APPS){const i=new Client(app,'infra',this.run,this.stateDir,'pilot-infra',{registry});await i.initialize();this.infra[app]=i;}
  if(reset)for(const app of APPS){const s=await this.infra[app].call('env.snapshot');const r=await this.infra[app].call('env.reset',{expected_version:s.version,profile:'sandbox'});if(r.status!=='ready')throw new Error(app+' reset '+JSON.stringify(r));}
  for(const app of APPS){const a=new Client(app,'agent',this.run,this.stateDir,'pilot-agent',{registry});await a.initialize();this.agent[app]=a;
   for(const t of (await a.request('tools/list')).result.tools){if(!t.name.startsWith('env.'))this.schemas[t.name]={app,...t};}}
 }
 async load({people,seeds,assets,objects,at}){
  const accounts=APPS.map(app=>({app_id:app,account_id:seeds[app].account_id,owner_person_id:seeds[app].owner_person_id}));
  for(const app of APPS){const c=this.infra[app],s=await c.call('env.snapshot'),bundle=clone(s.snapshot.resources.bundle),policies=clone(s.snapshot.policies);
   for(const p of Object.values(policies))p.constraints={};
   const mine=app==='files'?assets:[];bundle.catalog.assets=mine.map(a=>descriptor(a,bundle.dataset.dataset_id));bundle.blobs=Object.fromEntries(mine.map(a=>[a.asset_id,a.b64]));
   bundle.dataset.expected_counts={records:seeds[app][KEY[app]].length,assets:mine.length};
   const objKey=app==='mail'?'calendar':app;const ids=app==='mail'?objects.calendar:objects[app];
   const r=await c.call('env.load_seed',{expected_version:s.version,request_id:'seed',data:seeds[app],binding:{people,accounts,objects:{[objKey]:ids}},policies,bundle,virtual_now:at});
   if(r.status!=='ready')throw new Error(app+' seed: '+JSON.stringify(r).slice(0,1800));}
  this.now=at;this.saveMeta();
 }
 async advance(at){if(at===this.now)return;for(const app of APPS){const c=this.infra[app],s=await c.call('env.snapshot');const r=await c.call('env.advance_time',{request_id:`${this.prefix}t-${++this.seq}`,expected_version:s.version,virtual_now:at});if(r.status!=='committed')throw new Error(app+' advance '+JSON.stringify(r));}this.now=at;this.saveMeta();}
 async apply(ev){await this.advance(ev.at);
  if(ev.put){const buf=Buffer.from(ev.put.text,'utf8'),args={file:{filename:ev.put.filename,mime_type:'text/plain',base64:buf.toString('base64'),sha256:crypto.createHash('sha256').update(buf).digest('hex'),media:{}},expected_version:(await this.infra.files.call('env.snapshot')).version,request_id:ev.event_id};
   if(ev.put.id)args.id=ev.put.id;else args.parent_id=ev.put.parent_id;const r=await this.agent.files.call('files.put',args);if(r.status!=='committed')throw new Error(ev.event_id+' '+JSON.stringify(r).slice(0,500));return;}
  // An event may bring file contents (assets) for the records it adds. Core takes them as the App's bundle with the new
  // assets appended; expected_counts is the dataset after the event.
  const c=this.infra[ev.app],s=await c.call('env.snapshot');const {app,assets,expected_counts,...event}=ev;let bundle;
  if(assets&&assets.length){bundle=clone(s.snapshot.resources.bundle);for(const a of assets){const t=textAsset(a.asset_id,a.text,a.object_id,s.snapshot.data.account_id);bundle.catalog.assets.push(descriptor(t,bundle.dataset.dataset_id));bundle.blobs[a.asset_id]=t.b64;}bundle.dataset.expected_counts=expected_counts;}
  const r=await c.call('env.apply_event',{expected_version:s.version,event,...(bundle?{bundle}:{})});if(r.status!=='committed')throw new Error(ev.event_id+' '+JSON.stringify(r).slice(0,900));}
 tools(){return Object.values(this.schemas).map(t=>{const p=clone(t.inputSchema||{type:'object',properties:{}});if(p.properties){delete p.properties.expected_version;delete p.properties.request_id;}if(p.required)p.required=p.required.filter(x=>x!=='expected_version'&&x!=='request_id');return {name:t.name.replaceAll('.','__'),description:t.description||t.name,parameters:p};});}
 async call(name,args={}){const real=name.replaceAll('__','.'),t=this.schemas[real];if(!t)return {status:'error',message:'unknown tool '+name};const a={...args},req=t.inputSchema?.required||[];
  if(req.includes('expected_version'))a.expected_version=(await this.infra[t.app].call('env.snapshot')).version;if(req.includes('request_id'))a.request_id=`${this.prefix}agent-${++this.seq}`;
  let out;try{out=await this.agent[t.app].call(real,a);}catch(e){out={status:'error',message:String(e.message).slice(0,500)};}
  this.log.push({at:this.now,tool:real,args,status:out&&out.status});return out;}
 async callText(name,args){return JSON.stringify(readable(await this.call(name,args)));}
 async data(app){return (await this.infra[app].call('env.snapshot')).snapshot.data;}
 // The App's assets (starting files and anything attached since): ID, file name and, for text, the contents.
 async assets(app){return assetList((await this.infra[app].call('env.snapshot')).snapshot);}
 async close(){this.saveMeta();for(const g of [this.agent,this.infra])for(const c of Object.values(g))await c.close().catch(()=>{});if(!this.persist)fs.rmSync(this.stateDir,{recursive:true,force:true});}
}
module.exports={World,textAsset,readable,APPS,assetList};
