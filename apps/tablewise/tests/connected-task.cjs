'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const base=path.resolve(runtime,'..');
async function connect(t,seed,receivers,grants,clocks={}){
  const p=require(path.join(runtime,'prepare.cjs')).prepare(path.resolve(__dirname,'..'),
    Object.keys(receivers).map(a=>path.join(base,a==='mail'?'examples/apps':'apps',a)));
  const run='task',stateDir=path.join(p.root,'state'),lib=path.join(p.root,'runtime'),clients=[];
  t.after(async()=>{for(const c of clients.reverse())await c.close();p.cleanup();});
  fs.cpSync(runtime,lib,{recursive:true});
  const {Client}=require(path.join(lib,'client.cjs'));
  const management={},agent={};
  let seq=0;
  async function open(app,role){
    const c=new Client(app,role,run,stateDir,'connected',{registry:p.registry,initialProfile:role==='infra'?'sandbox':undefined});
    clients.push(c);await c.initialize();return c;
  }
  async function send(app,name,args){
    const {version}=await management[app].call('env.snapshot');
    const client=name.startsWith('env.')?management[app]:agent[app];
    const result=await client.call(name,{...args,expected_version:version,
      ...(name==='env.apply_event'?{}:{request_id:'step-'+ ++seq})});
    assert.equal(result.status,name==='env.load_seed'?'ready':'committed',JSON.stringify(result).slice(0,450));
    return result;
  }
  for(const [app,data] of Object.entries({tablewise:seed.data,...receivers})){
    management[app]=await open(app,'infra');
    agent[app]=await open(app,'agent');
    await send(app,'env.load_seed',{...(app==='tablewise'?seed:{binding:seed.binding,virtual_now:clocks[app]??seed.virtual_now}),data});
  }
  const config=path.join(p.root,'route.json');
  const source=seed.binding.accounts.find(a=>a.app_id==='tablewise'&&
    a.account_id===(seed.data.delivery?.sender_account_id||seed.data.account_id));
  fs.writeFileSync(config,JSON.stringify({schema_version:2,registry:'registry.json',authentication:{mode:'trusted-stdio'},
    publishers:[{...source,
      package_root:'apps/tablewise',contribution_ref:'contribution/contribution.json',allowed_recipients:grants}]}));
  const router=await require(path.join(lib,'messaging/src/router.cjs')).create({config,publisher:'tablewise',run,stateDir});
  clients.push(router);
  let now=seed.virtual_now;
  return {agent,management,router,
    async advance(virtual_now){for(const app of Object.keys(management))await send(app,'env.advance_time',{virtual_now});now=virtual_now;},
    write:(op,args)=>send('tablewise','tablewise.'+op,args),
    event:(op,payload)=>send('tablewise','env.apply_event',{event:{at:now,event_id:'event-'+ ++seq,operation:'dining.'+op,payload}}),
    async deliver(message){
      const receipt=await router.call('router.publish',{request_id:'deliver-'+ ++seq,message});
      assert.equal(receipt.status,'committed',JSON.stringify(receipt));return receipt.event_id;
    }};
}
module.exports=connect;
