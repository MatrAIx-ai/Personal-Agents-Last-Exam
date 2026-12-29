'use strict';
// Run from a checkout with Python Playwright and Chrome. Capture the public App UI only.
const path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../../..');
const id=path.basename(__dirname).replace(/-gui$/,'');
const app=path.join(root,'apps',id),out=path.join(app,'evidence/layout');
const tools=path.join(root,'skills/env/skills/gui-layout-compare/scripts');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const {start}=require(path.join(root,'runtime/web/server.cjs'));
function python(file,args){
  return new Promise((resolve,reject)=>{
    const proc=spawn(process.env.PYTHON||'python',[path.join(tools,file+'.py'),...args],{cwd:out,stdio:'inherit'});
    proc.on('error',reject);
    proc.on('close',code=>code?reject(Error(file+' failed')):resolve());
  });
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const pkg=prepare(app),run='layout',stateDir=path.join(pkg.root,'state');
  let host,infra;
  try{
    host=await start({app:id,registry:pkg.registry,run,stateDir});
    if(id==='warrantydesk'){
      const dataset=require(path.join(root,'datasets',id,'2025-2026/data.json'));
      infra=new Client(id,'infra',run,stateDir,'layout',{registry:pkg.registry});
      await infra.initialize();
      const seed=dataset.seeds[1];
      const result=await infra.call('env.load_seed',{expected_version:(await infra.call('env.snapshot')).version,
        virtual_now:seed.load_at,data:seed.data,binding:dataset.binding});
      if(result.status!=='ready')throw Error(result.status);
    }
    const pages=id==='transitwallet'?{planner:'/services',choice:'/services?from=Civic',ride:'/services?ride=M2-out-feb',
      wallet:'/wallet',history:'/history',messages:'/notifications',upcoming:'/upcoming',assistance:'/assistance'}:
      {home:'/devices',coverage:'/device?id=HD8KM42VNZ4',choice:'/service?id=HD8KM42VNZ4',estimate:'/options?id=HD8KM42VNZ4'};
    await python('layout_facts',['candidate.json','--width','1280','--height','900','--shots','shots-app',
      '--first',host.accessUrl,...Object.entries(pages).map(([name,url])=>name+'='+host.url+url)]);
    const f=path.join(out,'candidate.json'),data=JSON.parse(fs.readFileSync(f,'utf8'));
    for(const [name,item] of Object.entries(data)){
      if(item.measurement_error)throw Error(name+' failed');
      item.url=pages[name];
      item.shot=item.shot.replaceAll('\\','/');
    }
    if(id==='transitwallet'){
      const extra={};
      for(const key of Object.keys(require(path.join(out,'exclusions.json')))){
        if(!data[key])throw Error('Missing private view '+key);
        extra[key]=data[key];
        delete data[key];
      }
      fs.writeFileSync(path.join(out,'additional.json'),JSON.stringify(extra,null,2)+'\n');
    }
    fs.writeFileSync(f,JSON.stringify(data,null,2)+'\n');
    await python('layout_compare',['reference.json','candidate.json','--title',id]);
  }finally{
    await Promise.allSettled([host?.close(),infra?.close()]);
    pkg.cleanup();
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
