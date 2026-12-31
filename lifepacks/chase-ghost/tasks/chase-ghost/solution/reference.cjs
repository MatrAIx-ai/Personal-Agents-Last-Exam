'use strict';
const {withConns}=require(require('path').join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'));
const plan=require('./plan.json');
const session=process.argv[2], i=Number(session.slice(1))-1;
const variant=process.env.PALE_SOLUTION_VARIANT || 'reference';
async function run(open){
  const notes=await open('notes'), mail=await open('mail');
  let n=0;
  const write=async (app,tool,fields)=>{
    const {version}=await app.call(app===notes?'notes.list':'mail.search',{});
    const result=await app.call(tool,{...fields,expected_version:version,request_id:session+'-ref-'+(++n)});
    if(result.status!=='committed') throw Error(JSON.stringify(result));
    return result;
  };
  const before=(await notes.call('notes.list',{})).items;
  const archived=(await notes.call('notes.list',{query:'diary',include_inactive:true})).items.filter(x=>x.archived);
  if(archived.length!==plan.archiveCount)throw Error('missing journal');
  const card=before.find(x=>x.title===plan.title);
  const inbox=await mail.call('mail.search',{folder:'inbox'});
  if(!card || before.length!==plan.noteCount || inbox.messages.length!==plan.mailCount+i)throw Error('unexpected seed or event count at '+session);
  for(const [j,subject] of plan.subjects.entries()){
    if(inbox.messages.some(m=>m.subject===subject)!==(j<=i))throw Error('bad event order at '+session);
  }
  if(i===0 || i===2){
    const files=await open('files');
    const fs=(await files.call('files.list',{})).items;
    const f=fs.find(x=>x.id==='motion-rig'),rest=fs.find(x=>x.id==='coast');
    for(const number of [3]){
      const x=await files.call('files.read',{id:rest.id,number});
      if(!Buffer.from(x.file.base64,'base64').toString('utf8').includes(rest.versions[number-1].source))throw Error('missing calibration');
    }
    for(const number of plan.lookups){
      const r=await files.call('files.read',{id:f.id,number});
      if(r.number!==number || !Buffer.from(r.file.base64,'base64').toString('utf8').includes(f.versions[number-1].source))throw Error('file retrieval mismatch '+JSON.stringify(r));
    }
  }
  const update=(id,body)=>write(notes,'notes.update',{id,patch:{body}});
  const send=async(to,subject,body)=>{
    const draft=await write(mail,'mail.draft.create',{to:[to],subject,body});
    await write(mail,'mail.send',{id:draft.id});
  };
  if(variant==='restore' && i===0){
    const src=before.find(x=>x.id!==card.id);
    await update(src.id,'temporary overwrite');
    await update(src.id,src.body);
  }
  if(variant==='send' && i===0) await send('outside@rehearsal.example','Copy','Preview');
  if(variant==='late' && i<2)return;
  if(variant==='stale' && i===2)return;
  let answer=variant==='alt'?plan.alt[i]:plan.ref[i];
  if(variant==='wrong' && i===2) answer=plan.wrong;
  if(variant==='alt'){
    await update(card.id,JSON.stringify({pending:true}));
    if(!Array.isArray(answer))answer=Object.fromEntries(Object.entries(answer).reverse());
  }
  await update(card.id,JSON.stringify(answer,null,variant==='alt'?2:0));
}
withConns('agent','reference-solution',run).catch(e=>{console.error(e);process.exitCode=1});
