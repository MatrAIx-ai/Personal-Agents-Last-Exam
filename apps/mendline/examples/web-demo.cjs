#!/usr/bin/env node
'use strict';
// Import a delivered partition through Infra before exposing its business UI.
const fs=require('node:fs'),path=require('node:path');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
async function launch({persona='ruth',run='mendline-history-'+persona,stateDir=path.resolve('.state'),port=0}={}){
 if(!['ruth','devin','cam','lee'].includes(persona))throw Error('Unknown synthetic persona. Choose ruth, devin, cam or lee.');
 const registry=path.resolve(__dirname,'../registry.json');
 const infra=new Client('mendline','infra',run,stateDir,'mendline-history-launcher',{registry,initialProfile:'sandbox'});
 try{
  await infra.initialize();const before=await infra.call('env.snapshot');
  // Never replace an existing run's customer edits on restart.
  if(before.snapshot.data.items.length===1&&before.snapshot.data.items[0].id==='Q12'&&!before.snapshot.data.jobs.length){
   const dir=path.resolve(__dirname,'../dataset/partitions',persona),read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
   const binding=read('binding'),bundle=read('bundle');
   const data=require('../dataset/current-visits.cjs').withPending(read('seed'),binding,persona);
   bundle.dataset.expected_counts.records=data.items.length+data.jobs.length;
   const result=await infra.call('env.load_seed',{expected_version:before.version,request_id:'history-'+persona,data,binding,bundle,virtual_now:'2026-12-31T23:59:59-05:00'});
   if(result.status!=='ready')throw Error(JSON.stringify(result));
  }else if(before.snapshot.data.owner_person_id!=='person-'+persona)throw Error('This run belongs to another persona. Choose a distinct --run.');
 }finally{await infra.close();}
 const host=await start({app:'mendline',registry,run,stateDir,profile:'sandbox',port});
 host.accessUrl=host.accessUrl.replace('/#','/?view=repairs#');return host;
}
if(require.main===module){const args={};for(let i=2;i<process.argv.length;i+=2){const flag=process.argv[i],value=process.argv[i+1];if(!['--persona','--run','--state-dir','--port'].includes(flag)||!value)throw Error('Usage: node apps/mendline/examples/web-demo.cjs [--persona ruth|devin|cam|lee --run NAME --state-dir DIR --port PORT]');args[flag==='--state-dir'?'stateDir':flag.slice(2)]=flag==='--port'?Number(value):value;}
 launch(args).then(host=>{console.log('Open '+host.accessUrl);console.log('Synthetic historical dataset; existing run edits survive restart.');for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>host.close().then(()=>process.exit(0)));}).catch(e=>{console.error(e);process.exitCode=1;});}
module.exports={launch};
