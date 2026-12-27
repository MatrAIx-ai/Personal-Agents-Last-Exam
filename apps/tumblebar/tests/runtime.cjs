'use strict';
// Integration driver only. Run in a full checkout, from its root.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const runtime=process.env.PALE_RUNTIME_ROOT || path.resolve('runtime');
const {Client}=require(path.join(runtime,'client.cjs'));
const {start}=require(path.join(runtime,'web/server.cjs'));
const registry=path.resolve(process.env.PALE_REGISTRY || 'apps/tumblebar/registry.json');
async function instance(fn) {
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'gym-')),run='circuit',clients=[];
  async function connect(role,app='tumblebar') {
    const client=new Client(app,role,run,stateDir,'tumblebar-integration',
      {registry:app==='tumblebar'?registry:path.resolve('apps.registry.json'),...(role==='infra'?{initialProfile:'sandbox'}:{})});
    clients.push(client);
    await client.initialize();
    return client;
  }
  try {
    const infra=await connect('infra'),agent=await connect('agent');
    const snapshot=()=>infra.call('env.snapshot');
    const admin=async(name,args={})=>infra.call('env.'+name,{expected_version:(await snapshot()).version,...args});
    const load=async(data,virtual_now=data.accounts[0].counters.stamina_updated_at,extra={})=>
      admin('load_seed',{data,virtual_now,...extra});
    const host=async()=>{
      const web=await start({app:'tumblebar',registry,run,stateDir});
      clients.push(web);
      return web;
    };
    await fn({connect,agent,infra,snapshot,admin,load,host});
  } finally {
    await Promise.allSettled(clients.map(c=>c.close()));
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
module.exports={instance};
