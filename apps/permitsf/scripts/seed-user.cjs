'use strict';
// Infra helper, not an Agent route or tool. Selects one of 111 fictional, independently bound accounts.
const path=require('node:path'),{Client}=require('../../../runtime/client.cjs');
const bank=require('../fixtures/users.json'),plugin=require('../plugin.cjs');
const registry=path.resolve(__dirname,'../registry.json');
async function seedAccount({account,run,stateDir,role='sandbox'}){
 const chosen=bank.find(x=>x.account_id===account);
 if(!chosen)throw Error('Unknown synthetic account fixture');
 const infra=new Client('permitsf','infra',run,stateDir,'permit-fixture-loader',{registry,initialProfile:role});
 try{
  await infra.initialize();const snap=await infra.call('env.snapshot');
  const data=structuredClone(chosen.data),bundle=structuredClone(snap.snapshot.resources.bundle);
  // Recreate the baseline package-only bundle before switching to a different synthetic persona.
  bundle.catalog.assets=bundle.catalog.assets.filter(a=>a.scope.level==='package');
  const ids=new Set(bundle.catalog.assets.map(a=>a.asset_id));
  bundle.blobs=Object.fromEntries(Object.entries(bundle.blobs).filter(([id])=>ids.has(id)));
  bundle.dataset.expected_counts.assets=bundle.catalog.assets.length;
  bundle.dataset.expected_counts.records=plugin.records(data).length;
  const result=await infra.call('env.load_seed',{expected_version:snap.version,request_id:'select-'+account+'-'+snap.version.epoch,data,binding:chosen.binding,policies:snap.snapshot.policies,bundle});
  if(result.status!=='ready')throw Error('Fixture load failed: '+JSON.stringify(result));
  return {account,run,source:'synthetic account bank',applications:data.applications.length,version:result.version};
 }finally{await infra.close();}
}
module.exports={seedAccount};
if(require.main===module){const [account,run,stateDir]=process.argv.slice(2);if(!account||!run||!stateDir)throw Error('Usage: node seed-user.cjs ACCOUNT RUN STATE_DIR');seedAccount({account,run,stateDir}).then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e.message);process.exitCode=1;});}
