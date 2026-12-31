#!/usr/bin/env node
'use strict';
// Opens the storefront on an evaluation household: node apps/lifedepot/scripts/serve.cjs [okafor|raman|kowalski|minimal] [PORT]
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),app=path.resolve(__dirname,'..'),{start}=require(path.join(root,'runtime/web/server.cjs')),{Client}=require(path.join(root,'runtime/client.cjs'));
const load=f=>JSON.parse(fs.readFileSync(path.join(app,f),'utf8'));
async function open(account='okafor',{port=0,run='store-'+account,stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lifedepot-'))}={}){
  const registry=path.join(root,'lifedepot.registry.json'),host=await start({app:'lifedepot',registry,run,stateDir,port});
  const infra=new Client('lifedepot','infra',run,stateDir,'lifedepot-serve',{registry});await infra.initialize();
  if(account!=='minimal'){
    const dir='examples/evaluation/ld-acct-'+account,s=await infra.call('env.snapshot',{});
    const out=await infra.call('env.load_seed',{expected_version:s.version,data:load(dir+'/seed.json'),binding:load(dir+'/binding.json'),policies:load('fixtures/policies.json'),virtual_now:load(dir+'/clock.json').initial_time,request_id:'serve-seed'});
    if(!['ready','committed'].includes(out.status))throw Error('Seed rejected: '+JSON.stringify(out).slice(0,400));
  }
  const event=async(operation,payload,at)=>{const s=await infra.call('env.snapshot',{}),out=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'evt-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),at:at||s.snapshot.virtual_now,operation:'lifedepot.'+operation,payload}});if(out.status!=='committed')throw Error(`${operation}: ${out.status} ${out.message||''}`);return out;};
  return {...host,infra,event,close:async()=>{await infra.close();await host.close();}};
}
module.exports={open};
if(require.main===module)open(process.argv[2],{port:Number(process.argv[3]||0)}).then(h=>{console.log('Open '+h.accessUrl);for(const s of ['SIGINT','SIGTERM'])process.once(s,()=>h.close().then(()=>process.exit(0)));}).catch(e=>{console.error(e.message);process.exit(1);});
