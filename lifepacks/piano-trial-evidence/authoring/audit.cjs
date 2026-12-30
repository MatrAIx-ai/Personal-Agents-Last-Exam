'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {history,zone,start}=require('../tasks/piano-trial-evidence/context/history.cjs');
const {apps,workspace}=require('./workspace.cjs');
const core=path.resolve(process.argv[2]);
const {Client}=require(path.join(core,'runtime/client.cjs'));
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
async function audit(reverse){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cole-'));
 const rows=history(reverse),days=new Set(),counts={},ids=new Set();
 try{
  for(const app of apps){
   const connect=role=>new Client(app,role,'pianohome',dir,'piano-audit',{registry:path.join(core,'apps.registry.json'),initialProfile:role==='infra'?'sandbox':undefined});
   const infra=connect('infra');let agent;
   try{
    await infra.initialize();
    const before=await infra.call('env.snapshot');
    const r=await infra.call('env.load_seed',{expected_version:before.version,...workspace(core,app,reverse)});
    assert.equal(r.status,'ready',app+' '+JSON.stringify(r).slice(0,450));
    agent=connect('agent');await agent.initialize();
    counts[app]=0;
    for(const row of rows.filter(x=>x.app===app)){
     const {id,at,text}=row;
     assert(!ids.has(id));ids.add(id);
     const response=await agent.call(app+'.get',{id});
     const rec=response.item||response.message||response.event;
     assert.equal(rec?.id,id,app+' '+JSON.stringify(response).slice(0,260));
     counts[app]++;
     if(app==='calendar'){
      assert.equal(rec.start,at);assert.equal(rec.location,row.location);assert.equal(rec.status,'confirmed');
      assert.equal(Date.parse(rec.end)-Date.parse(at),2700000);continue;
     }
     const stamp=rec.received_at||rec.created_at;
     assert.equal(stamp,at);
     assert(Date.parse(stamp)<Date.parse(start));
     const local=date.format(new Date(stamp));assert.equal(local,at.slice(0,10));days.add(local);
     const actual=app==='files'?Buffer.from((await agent.call('files.read',{id})).file.base64,'base64').toString():rec.body||rec.text;
     assert.equal(actual,text);
    }
    console.error(app,counts[app]);
   }finally{await agent?.close();await infra.close();}
  }
  assert.equal(ids.size,rows.length);assert(days.size>=320);
  return {read:ids.size,counts,distinct_personal_history_days:days.size,calendar_dates_counted:false};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
async function main(){
 const a=history(),b=history(true);
 assert.equal(a.length,b.length);
 assert.deepEqual(a.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(b[i])).map(r=>r.id),['p-trials']);
 for(const app of apps.filter(x=>x!=='files'))assert.deepEqual(workspace(core,app),workspace(core,app,true));
 const baseline=await audit(false),alternate=await audit(true);
 assert.deepEqual(baseline,alternate);
 console.log(JSON.stringify({baseline,alternate,changed_record:'p-trials'},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
