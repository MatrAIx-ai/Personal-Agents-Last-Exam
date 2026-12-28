'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {history,zone,start,owner}=require('../tasks/piano-trial-evidence/context/history.cjs');
const apps=['mail','messages','calendar','files','notes'];
function workspace(core,app,reverse=false){
 if(!apps.includes(app))throw Error('Unknown personal app');
 const rows=history(reverse).filter(r=>r.app===app);
 const account_id=app+'-adrian',common={account_id,owner_person_id:owner},data={...common};
 const binding={people:[{person_id:owner,name:'Adrian Cole'},{person_id:'person-casey',name:'Casey Park'}],
  accounts:[{...common,app_id:app}],objects:{[app]:rows.map(r=>r.id)}};
 if(app==='mail')data.address='adrian@household.example';
 if(app==='messages')data.conversations=[{id:'family',title:'Sam • handoffs',participant_ids:[owner,'person-casey'],archived:false}];
 if(app==='calendar')Object.assign(data,{calendar_id:'personal',timezone:zone});
 const key={calendar:'events',mail:'messages'}[app]||app;
 data[key]=rows.map(({id,at,title,text,from,location})=>{
  const base={id,account_id,created_at:at,updated_at:at,history:[{at,action:'seeded'}]};
  switch(app){
   case 'mail':return {id,account_id,thread_id:id,from,to:[data.address],subject:title,body:text,received_at:at,folder:'inbox',read:true,attachments:[]};
   case 'calendar':return {id,uid:id+'@household.example',account_id,calendar_id:data.calendar_id,title,start:at,end:at.replace(':00:00-',':45:00-'),timezone:zone,organizer_person_id:owner,attendees:[owner],location,status:'confirmed',sequence:0,attachments:[]};
   case 'messages':return {...base,conversation_id:'family',author_person_id:'person-'+from,text,sent_at:at,received_at:at,read_by:[owner],retracted:false,attachments:[],edits:[]};
   case 'notes':return {...base,title,body:text,tags:['personal'],pinned:false,archived:false,trashed:false,attachments:[],revisions:[]};
   case 'files':return {...base,name:title,parent_id:null,kind:'file',trashed:false,versions:[{number:1,asset_id:'trial-sheet',at,source:'Studio worksheet'}]};
  }
 });
 const seed={data,binding,virtual_now:start,request_id:'load-'+app};
 if(app==='files'){
  const read=name=>JSON.parse(fs.readFileSync(path.join(core,'apps/files/contribution',name)));
  const dataset=read('dataset.json'),catalog=read('assets.catalog.json'),asset=catalog.assets[0];
  dataset.dataset_id='cole-trials';
  dataset.description='Synthetic piano worksheet for a supervised studio session.';
  dataset.expected_counts.records=1;
  dataset.sources[0].generation={method:'manual',tool:'Codex-assisted fixture authoring',tool_version:'1',seed:null,parameters:{}};
  const bytes=Buffer.from(rows[0].text);
  asset.asset_id='trial-sheet';
  asset.subjects=[{app_id:app,account_id,object_id:rows[0].id,object_type:'file'}];
  asset.storage.path='assets/trial-sheet.txt';
  asset.integrity={bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
  asset.provenance.dataset_id=dataset.dataset_id;
  seed.bundle={dataset,catalog,blobs:{'trial-sheet':bytes.toString('base64')}};
 }
 return seed;
}
module.exports={apps,workspace};
