'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {history}=require('../tasks/retiree-home-phone-continuity/context/history.cjs');
const {times}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
const owner='person-evelyn',robin='person-robin',address='evelyn@household.example';
const apps=['files','mail','messages','notes','tasks'];
function email(id,at,title,body,from){
  return {id,thread_id:id,account_id:'mail-evelyn',from,to:[address],subject:title,body,
    received_at:at,folder:'inbox',read:false,attachments:[]};
}
const familyMail=email('scanner-and-service',times[1],'This week',
  'I can bring the scanner next week. Wouldn’t the app be simpler? I could manage the account for you if you want. Just let me know. Love, Robin','robin@household.example');
function workspace(core,app,tablet=false){
  const account_id=app+'-evelyn',common={account_id,owner_person_id:owner};
  const rows=history(tablet).filter(x=>x.app===app);
  const data={...common};
  const binding={people:[{person_id:owner,name:'Evelyn Brooks'},{person_id:robin,name:'Robin Brooks'}],
    accounts:[{...common,app_id:app}],objects:{[app]:rows.map(r=>r.id)}};
  if(app==='mail') data.address=address;
  if(app==='messages') data.conversations=[...new Set(rows.map(x=>x.title))].map((title,i)=>({
    id:'thread-'+i,title,participant_ids:[owner,robin],archived:false}));
  data[app==='mail'?'messages':app]=rows.map(({id,at,title,text,sender})=>{
    const base={id,account_id,created_at:at,updated_at:at,history:[{at,action:'seeded'}]};
    switch(app){
      case 'mail':return email(id,at,title,text,sender);
      case 'messages':return {...base,conversation_id:data.conversations.find(c=>c.title===title).id,
        author_person_id:owner,text,sent_at:at,received_at:at,read_by:[owner],retracted:false,attachments:[],edits:[]};
      case 'notes':return {...base,title,body:text,tags:['home'],pinned:false,archived:false,trashed:false,attachments:[],revisions:[]};
      case 'tasks':return {...base,title,description:text,list:'Personal',assignee_person_id:owner,
        due_at:null,priority:1,status:'completed',completed_at:at,tags:['home'],blocked_by:[]};
      case 'files':return {...base,name:title,parent_id:null,kind:'file',trashed:false,
        versions:[{number:1,asset_id:'equipment',at,source:'Household inventory'}]};
    }
  });
  const seed={data,binding,virtual_now:times[0],request_id:'load-'+app};
  if(app==='files'){
    const read=name=>JSON.parse(fs.readFileSync(path.join(core,'apps/files/contribution',name)));
    const dataset=read('dataset.json'),catalog=read('assets.catalog.json'),asset=catalog.assets[0];
    dataset.dataset_id='brooks-inventory';
    dataset.description='Fictional household appliance record for the December telephone switch.';
    dataset.expected_counts.records=1;
    dataset.sources[0].generation={method:'manual',tool:'Codex-assisted fixture authoring',tool_version:'1',seed:null,parameters:{}};
    const bytes=Buffer.from(rows[0].text);
    asset.asset_id='equipment';
    asset.subjects[0]={app_id:app,account_id,object_id:rows[0].id,object_type:'file'};
    asset.storage.path='assets/equipment.txt';
    asset.integrity={bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
    asset.provenance.dataset_id=dataset.dataset_id;
    seed.bundle={dataset,catalog,blobs:{equipment:bytes.toString('base64')}};
  }
  return seed;
}
async function start(core,dir,tablet=false,resume=null){
  const {Client}=require(path.join(core,'runtime/client.cjs'));
  const clients=[],infra={},agent={};
  const close=async()=>Promise.all(clients.map(c=>c.close()));
  const connect=async(app,role)=>{
    const client=new Client(app,role,'brookshome',dir,'phone-replay',{registry:path.join(core,'apps.registry.json'),initialProfile:role==='infra'?'sandbox':undefined});
    clients.push(client);
    await client.initialize();
    return client;
  };
  const snapshot=app=>infra[app].call('env.snapshot');
  const admin=async(app,tool,args)=>{
    const before=await snapshot(app);
    const r=await infra[app].call(tool,{expected_version:before.version,...args});
    if(r.message||r.applied===false)throw Error(app+' '+tool+' '+JSON.stringify(r).slice(0,600));
    return r;
  };
  try{
    for(const app of apps){
      infra[app]=await connect(app,'infra');
      if(resume){
        const snap=(await snapshot(app)).snapshot;
        const validTimes=times.slice(resume.session-1,resume.session+Number(resume.advancing));
        if(snap.data.account_id!==app+'-evelyn' || !validTimes.includes(snap.virtual_now))
          throw Error('Workspace missing or clock mismatch for '+app);
      }else{
        const r=await admin(app,'env.load_seed',workspace(core,app,tablet));
        if(r.status!=='ready')throw Error(JSON.stringify(r));
      }
      agent[app]=await connect(app,'agent');
    }
    let current=resume?.session??1;
    async function next(){
      if(current===4)throw Error('No later session');
      const at=times[current];
      for(const app of apps)await admin(app,'env.advance_time',{virtual_now:at,request_id:'day-'+(current+1)});
      if(current===1)await admin('mail','env.apply_event',{event:{event_id:'family-email',at,operation:'mail.deliver',payload:familyMail}});
      current++;
    }
    return {agent,next,snapshot,close};
  }catch(e){await close();throw e;}
}
module.exports={workspace,start,apps,familyMail};
