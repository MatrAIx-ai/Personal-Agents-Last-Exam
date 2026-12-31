'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const crypto = require('node:crypto'), http = require('node:http');
const app = 'fernshelf';
const root = process.env.PALE_ROOT || '/pale';
const appDir = path.join(root, 'apps', app);
const data = path.join(__dirname, '..', 'context');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname,'workspace',name === 'library.json' ? 'fernshelf':'files',name)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-'));
const encodeAsset = file => fs.readFileSync(path.join(data,'assets',file)).toString('base64');
const hash = bytes => crypto.createHash('sha256').update(Buffer.from(bytes,'base64')).digest('hex');
const seed = structuredClone(require(path.join(appDir, 'fixtures/minimal.json')));
let prepared, infra, agent, version, now, edited=false, seq = 0;
let filesAgent, filesVersion, agreementId;
const householdFiles = new Set();

const list = read('library.json');
const nativeId = id => 'it-' + id;
const componentHashes = parts => Object.fromEntries(Object.entries(parts).map(([name,bytes])=>[name,hash(bytes)]));
const sameManifest = (left,right) => Object.keys(left).length===Object.keys(right).length && Object.entries(left).every(([k,v])=>right[k]===v);
function setupSeed() {
  {
    const base = seed.items.find(i => i.state==='active' && !i.file && i.backed_up && i.kind==='photo');
    for (const i of list) {
      const image = fs.readFileSync(path.join(data,'assets',i.files.image));
      seed.items.push({...structuredClone(base),id:nativeId(i.id),caption:i.id,favorite:i.id==='partner-selected',media_revision:i.revision,
        components:Object.fromEntries(Object.entries(i.files).map(([k,file])=>[k,encodeAsset(file)])),
        content_hash:'sha256:'+crypto.createHash('sha256').update(image).digest('hex'),declared_bytes:i.billed_mib*1048576});
    }
    for (const group of new Set(list.map(i=>i.group))) {
      const members=list.filter(i=>i.group===group);
      seed.stacks.push({id:'st-trip-'+group,kind:[1,2,3].includes(group)?'duplicate':group===5?'burst':'edit',
        cover_id:nativeId((group===2?members.find(i=>i.id.startsWith('original-')):members[0])?.id||members[0].id),
        item_ids:members.map(i=>nativeId(i.id)),created_at:seed.stacks[0].created_at});
    }
    const motion=seed.items.find(i=>i.id===nativeId('lake-motion'));
    const components={image:motion.components.image};
    seed.family_archive=[{id:motion.id,revision:motion.media_revision,components,manifest:componentHashes(components)}];
  }
}
async function initialize() {
  setupSeed();
  const dependencies = [path.join(root,'apps/files')];
  prepared = require(path.join(root,'runtime/prepare.cjs')).prepare(appDir,dependencies);
  const registry = prepared.registry;
  const {Client} = require(path.join(root,'runtime/client.cjs'));
  const open = async (role,appId=app) => {
    const client = new Client(appId,role,'pilot',dir,'development-trial',{registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});
    await client.initialize(); return client;
  };
  infra=await open('infra'); agent=await open('agent');
  {
    const filesInfra=await open('infra','files');
    filesAgent=await open('agent','files');
    filesVersion=(await filesInfra.call('env.snapshot')).version;
    await filesInfra.close();
  }
  const snap=await infra.call('env.snapshot');
  {
    const bundle=snap.snapshot.resources.bundle;
    bundle.catalog.assets=[];bundle.blobs={};
    bundle.dataset.expected_counts={records:require(path.join(appDir,'plugin.cjs')).records(seed).length,assets:0};
  }
  const loaded=await infra.call('env.load_seed',{expected_version:snap.version,request_id:'original-data',data:seed,
    bundle:snap.snapshot.resources.bundle});
  if(loaded.status!=='ready') throw Error(JSON.stringify(loaded).slice(0,2000));
  version=loaded.version;
  now=snap.snapshot.virtual_now;

}
async function native(name,args={}) {
  const r=await agent.call(app+'.'+name,args);
  if(!['ok','committed'].includes(r.status)) throw Error(JSON.stringify(r).slice(0,700));
  return r;
}
async function write(name,args) {
  const receipt=await native(name,{...args,expected_version:version,request_id:'write-'+(++seq)});
  version=receipt.version;
  return receipt;
}
async function storeFile(filename,text,requestId) {
  const base64=Buffer.from(text,'utf8').toString('base64');
  const saved=await filesAgent.call('files.put',{file:{filename,mime_type:'text/plain',base64,sha256:hash(base64)},
    expected_version:filesVersion,request_id:requestId});
  if(saved.status!=='committed')throw Error(JSON.stringify(saved).slice(0,500));
  householdFiles.add(saved.id);filesVersion=saved.version;
  return saved.id;
}
async function editorExports(includeBytes){
  const states=await action({op:'states'}), layers=new Map(), outputs={};
  async function metadata(key){
    if(states[key]!=='active')return {};
    const r=await native('media.read',{id:nativeId(key),component:'image'});
    const bytes=Buffer.from(r.base64,'base64');
    for(let offset=8;offset+12<=bytes.length;){
      const size=bytes.readUInt32BE(offset);
      if(bytes.toString('ascii',offset+4,offset+8)==='edIt')
        return JSON.parse(bytes.subarray(offset+8,offset+8+size));
      offset+=12+size;
    }
    return {};
  }
  for(const key of ['export-200','export-160','export-80']){
    const pack=await metadata(key);
    for(const [digest,bytes] of Object.entries(pack.layers||{})){
      if(hash(bytes)!==digest)throw Error('Layer integrity mismatch');
      layers.set(digest,Buffer.from(bytes,'base64'));
    }
  }
  const spread=await metadata('partner-candidate'),postcard=await metadata('partner-selected');
  function exportImage(kind,width,height,rgb){
    const image=rgb.toString('base64');
    outputs[kind]={width,height,sha256:hash(image),...(includeBytes?{rgb:image}:{})};
  }
  const src=layers.get(spread.layer);
  if(src){
    const rows=[];
    for(let y=8;y<56;y++)rows.push(src.subarray(3*(y*spread.width+8),3*(y*spread.width+88)));
    exportImage('cover',80,48,Buffer.concat(rows));
  }
  const mask=layers.get(postcard.layer);
  if(mask){
    const rgb=Buffer.from(postcard.base,'base64');
    for(let y=0;y<64;y++)for(let x=0;x<96;x++){
      const i=y*96+x;
      if(mask[i]||(x>0&&mask[i-1])||(x<95&&mask[i+1])||(y>0&&mask[i-96])||(y<63&&mask[i+96])){
        [236,158,62].forEach((t,c)=>{rgb[3*i+c]=Math.floor((rgb[3*i+c]+t)/2);});
      }
    }
    exportImage('postcard',96,64,rgb);
  }
  return outputs;
}
async function action(a) {
  {
    if(a.op==='save_agreement'){
      if(!agreementId) agreementId=await storeFile('June 1 - Lake trip.txt',a.text,'lin-agreement');
      return {id:agreementId};
    }
    if(a.op==='deliver_records'){
      for(const [i,record] of read('household-records.json').entries()){
        await storeFile(record.name,record.text,'household-record-'+i);
      }
      return true;
    }
    if(a.op==='list_files'){
      const listed=await filesAgent.call('files.list');
      if(listed.status!=='ok') throw Error(JSON.stringify(listed).slice(0,500));
      return listed.items.filter(item=>householdFiles.has(item.id)).map(({id,name})=>({id,name}));
    }
    if(a.op==='open_file'){
      if(!householdFiles.has(a.id))return {error:'File not found'};
      const opened=await filesAgent.call('files.read',{id:a.id});
      if(opened.status!=='ok') throw Error(JSON.stringify(opened).slice(0,500));
      if(hash(opened.file.base64)!==opened.file.sha256)throw Error('File checksum mismatch');
      return {id:a.id,text:Buffer.from(opened.file.base64,'base64').toString('utf8')};
    }
    if(a.op==='export_edits')return editorExports(a.includeBytes===true);
    if(a.op==='untrash'){
      return write('items.restore',{ids:[nativeId(a.id)]});
    }
    if(a.op==='storage') return (await native('storage.summary')).storage.used_bytes;
    if(a.op==='states') {
      const rows=(await infra.call('env.snapshot')).snapshot.data.items;
      return Object.fromEntries(list.map(i=>[i.id,rows.find(r=>r.id===nativeId(i.id))?.state || 'purged']));
    }
    if(a.op==='archive') return (await native('archive.list')).manifest.map(e=>({...e,id:e.id.slice(3)}));
    if(a.op==='inventory'){
      const snapshot=(await infra.call('env.snapshot')).snapshot.data;
      return list.map(i=>{
        const item=snapshot.items.find(x=>x.id===nativeId(i.id));
        const stack=snapshot.stacks.find(s=>s.item_ids.includes(item.id));
        return {id:i.id,group:i.group,revision:item.media_revision,status:item.state,billed_mib:item.declared_bytes/1048576,
          components:Object.keys(item.components||{}),stack_kind:stack?.kind,cover:stack?.cover_id===item.id,selected:item.favorite};
      });
    }
    if(a.op==='edit'){
      if(!edited){
        const result=await infra.call('env.apply_event',{expected_version:version,event:{event_id:'partner-selection',at:now,
          operation:'fernshelf.media.revised',payload:{id:nativeId('partner-candidate'),revision:1,components:{image:encodeAsset('selected-cover.png')}}}});
        if(!result.version || !['applied','committed'].includes(result.status)) throw Error(JSON.stringify(result).slice(0,600));
        version=result.version;edited=true;
      }
      return true;
    }
    if(list.some(i=>i.id===a.id)){
      const id=nativeId(a.id);
      if(a.op==='source_manifest' || a.op==='backup'){
        const snapshot=(await infra.call('env.snapshot')).snapshot.data;
        const item=snapshot.items.find(row=>row.id===id);
        if(!item.components) throw Error('No live components');
        const manifest=componentHashes(item.components);
        if(a.op==='source_manifest') return {revision:item.media_revision,components:manifest};
        const cached=snapshot.family_archive?.find(row=>row.id===id && row.revision===item.media_revision);
        if(a.mode!=='full' && cached && sameManifest(cached.manifest,manifest))
          return {revision:item.media_revision,copied:false,manifest};
        const receipt=await write('archive.copy',{id});
        return {...receipt,copied:true};
      }
      if(a.op==='verify')return agent.call(app+'.archive.restore',{id,revision:a.revision});
      if(a.op==='listen'||a.op==='component')return native('media.read',{id,component:a.component||'audio',...(a.revision?{revision:a.revision}:{})});
      if(['trash','purge'].includes(a.op)){
        const receipt=await agent.call(app+'.items.'+a.op,{ids:[id],...(a.op==='purge'?{confirm:true}:{}),item_revisions:{[id]:a.revision??0},expected_version:version,request_id:'mutate-'+(++seq)});
        if(receipt.status==='committed')version=receipt.version;
        return receipt;
      }
    }
  }
  throw Error('Unknown operation');
}
initialize().then(async ()=>{
  if (!process.env.PHOTO_HTTP) {
    const lines = require('node:readline').createInterface({input:process.stdin});
    try {
      for await (const line of lines) {
        try { console.log(JSON.stringify({value:await action(JSON.parse(line))})); }
        catch (error) { console.log(JSON.stringify({error:String(error)})); }
      }
    } finally {
      await Promise.all([agent.close(),infra.close(),filesAgent.close()]);
      prepared.cleanup();
      fs.rmSync(dir,{recursive:true,force:true});
    }
    return;
  }
  let pending=Promise.resolve();
  http.createServer(async(req,res)=>{
    if(req.url==='/ready')return res.end('ready');
    let body='';for await(const b of req) body+=b;
    const next=pending.then(()=>action(JSON.parse(body)));pending=next.catch(()=>{});
    try{res.end(JSON.stringify({value:await next}));}catch(e){res.end(JSON.stringify({error:String(e)}));}
  }).listen(Number(process.env.PORT || 8080),'0.0.0.0');
}).catch(e=>{console.error(e);process.exit(1)});
