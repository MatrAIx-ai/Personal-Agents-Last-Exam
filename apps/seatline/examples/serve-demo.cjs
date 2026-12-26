'use strict';
const path=require('node:path'),{packageDir,runtimeDirectory}=require('../support/runtime.cjs'),runtime=runtimeDirectory(),{Client}=require(path.join(runtime,'client.cjs'));
(async()=>{const registry=path.join(packageDir,'registry.json'),run=process.env.SEATLINE_RUN||'seatline-demo-v1',stateDir=path.resolve(process.env.SEATLINE_STATE_DIR||'.state'),host=await require(path.join(runtime,'web/server.cjs')).start({app:'seatline',registry,run,stateDir,port:Number(process.env.PORT||8793)}),infra=new Client('seatline','infra',run,stateDir,'trusted-seatline-demo',{registry});await infra.initialize();let busy=false,closing=false;
 const timer=setInterval(async()=>{if(busy||closing)return;busy=true;try{await require('./actor.cjs').tick(infra);}catch(e){console.error('Recipient/provider processing delayed: '+e.message);}finally{busy=false;}},1500);
 console.log('Open '+host.accessUrl);console.log('Synthetic demo: Alex accepts eligible invitations; Jo waits. Clock and management stay Infra-only.');
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{closing=true;clearInterval(timer);while(busy)await new Promise(r=>setTimeout(r,20));await infra.close();await host.close();process.exit(0);});
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
