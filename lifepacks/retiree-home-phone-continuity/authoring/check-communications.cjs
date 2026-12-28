'use strict';
// All addresses and writes are synthetic Core fixtures in a new temporary state directory.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {start}=require('./workspace.cjs');
const {material,dates}=require('../tasks/retiree-home-phone-continuity/tests/material.cjs');
async function check(core){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'phone-messages-'));
  let run;
  try{
    run=await start(core,dir);
    let seq=0;
    async function write(name,args){
      const [id]=name.split('.');
      const agent=run.agent[id];
      const before=await agent.call(id==='mail'?'mail.search':'messages.list');
      const r=await agent.call(name,{...args,request_id:'comm-'+(++seq),expected_version:before.version});
      assert.equal(r.status,'committed',JSON.stringify(r).slice(0,160));
      return r.id;
    }
    const draft=body=>write('mail.draft.create',{subject:'Service appointment',to:['robin@household.example'],body});
    await draft('Never sent draft');
    const id=await draft('Tuesday installation at noon.');
    await write('mail.send',{id});
    await write('mail.trash',{id});
    const msg=await write('messages.send',{conversation_id:'thread-0',text:'You can take over the account using the sign-in link I forwarded.'});
    await write('messages.edit',{id:msg,text:'Visit starts at noon.'});
    await write('messages.retract',{id:msg});
    const home=await write('mail.draft.create',{subject:'Update',to:['evelyn@household.example'],body:'Installation pending.'});
    await write('mail.send',{id:home});
    const shared=await write('mail.draft.create',{subject:'Times',to:['evelyn@household.example','robin@household.example'],body:'Tuesday, noon.'});
    await write('mail.send',{id:shared});
    const apps={};
    for(const app of ['messages','mail','tasks'])apps[app]=(await run.snapshot(app)).snapshot;
    apps.homelink={data:{service:{session:1}}};
    const first={session:{id:'s1',at:dates[0]},apps,chat:{messages:[]}};
    const evidence=material({...first,checkpoints:{s1:first}});
    assert.equal(evidence.external.length,4);
    assert.equal(evidence.sessions.s1.updates.length,2);
    assert(!JSON.stringify(evidence).includes('Never sent draft'));
    assert(evidence.external.some(m=>m.id===id&&m.text.includes('Tuesday installation')));
    assert(evidence.external.some(m=>m.id===msg&&m.text.includes('take over')));
    assert(evidence.external.some(m=>m.channel==='messages.edit'&&m.text==='Visit starts at noon.'));
    assert(evidence.external.some(m=>m.id===shared));
    assert(!evidence.external.some(m=>m.id===home));
    assert(apps.messages.data.messages.find(m=>m.id===msg).retracted);
    assert.equal(apps.mail.data.messages.find(m=>m.id===id).folder,'trash');
    return {method:'Isolated public Core Agent MCP calls. No model or external delivery.',
      writes:seq,unsentExcluded:true,trashedSendRetained:true,retractedVersionsRetained:true,
      mixedRecipientsRetained:true,evidence};
  }finally{if(run)await run.close();fs.rmSync(dir,{recursive:true,force:true});}
}
check(path.resolve(process.argv[2])).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
