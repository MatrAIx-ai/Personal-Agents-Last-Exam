'use strict';
// Authenticate a fresh local web session without writing its access token into evidence.
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),dir=path.resolve(__dirname,'../evidence/layout');
const {start}=require(path.join(root,'runtime/web/server.cjs'));
async function main(){
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'signaldesk-layout-'));
  let host;
  try{
    host=await start({app:'signaldesk',stateDir,registry:path.resolve(__dirname,'../registry.json'),run:'layout'});
    const child=spawn(process.env.PYTHON||'python',[path.join(root,'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'),
      path.join(dir,'candidate.json'),'--width','1366','--height','900','--shots',path.join(dir,'app-shots'),
      '--first',host.accessUrl,'--click','plans=Compare plans','plans='+host.url+'/'],{stdio:'inherit'});
    const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
    if(code!==0)throw Error('Candidate measurement failed.');
  }finally{if(host)await host.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
