'use strict';
const path=require('node:path');
const root=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(path.join(root,'prepare.cjs'));
const {start}=require(path.join(root,'web/server.cjs'));
const copy=prepare(path.join(__dirname,'..'));
async function main(){
  const host=await start({app:'pricewatch',registry:copy.registry,profile:process.env.PROFILE||'sandbox',
    stateDir:path.resolve(process.env.STATE_DIR||'.state'),run:process.env.RUN_ID||'pantry',port:Number(process.env.PORT||0)});
  console.log('Open '+host.accessUrl);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await host.close();copy.cleanup();});
}
main().catch(e=>{copy.cleanup();console.error(e.message);process.exitCode=1;});
