'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');

const appDir = path.resolve(__dirname,'..');
const root = path.resolve(appDir,'../..');
const seeds = ['gui-demo','rejected-pr','locked-project','owner-library','release-attribution','minimal'];
async function startDemo({seed='gui-demo',port=0,directory=path.join(root,'.state','forkyard-gui'),profile='sandbox'}={}) {
  if (!seeds.includes(seed)) throw Error('Unknown seed: '+seed);
  fs.mkdirSync(directory,{recursive:true});
  const stateDir = fs.mkdtempSync(path.join(directory,seed+'-'));
  const run = 'forkyard-gui';
  const host = await start({app:'forkyard',registry:path.join(appDir,'registry.json'),run,stateDir,profile,port});
  const client = new Client('forkyard','infra',run,stateDir,'demo-seed',{registry:host.registry});
  try {
    await client.initialize();
    let dir = path.join(appDir,'examples/task-data',seed);
    if (seed==='minimal') dir = path.join(appDir,'fixtures');
    if (seed==='gui-demo') dir = path.join(appDir,'examples',seed);
    const read = file=>JSON.parse(fs.readFileSync(path.join(dir,file+'.json'),'utf8'));
    const loaded = await client.call('env.load_seed',{
      expected_version:(await client.call('env.snapshot')).version,request_id:'load-demo',
      data:read(seed==='minimal'?'minimal':'seed'),binding:read('binding'),policies:read('policies'),
      virtual_now:seed==='release-attribution'?'2026-11-24T16:00:00+08:00':'2026-11-18T09:00:00-08:00'
    });
    if (loaded.status!=='ready') throw Error(loaded.message || loaded.status);
    return host;
  } catch (error) {
    await host.close();
    throw error;
  } finally { await client.close(); }
}
if (require.main===module) {
  const {values} = require('node:util').parseArgs({options:{seed:{type:'string'},port:{type:'string'}}});
  startDemo({seed:values.seed,port:Number(values.port || 0)}).then(host=>{
    console.log('Open '+host.accessUrl);
    for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>host.close());
  }).catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={startDemo};
