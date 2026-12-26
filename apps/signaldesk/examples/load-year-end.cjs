'use strict';
const path=require('node:path');
const {Client}=require(path.join(process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime'),'client.cjs'));
const data=require('../fixtures/year-end.json');
const {records}=require('../plugin.cjs');
async function load(infra){
  const {snapshot,version}=await infra.call('env.snapshot');
  const bundle=structuredClone(snapshot.resources.bundle);
  bundle.dataset.dataset_id='signaldesk-year-end';
  bundle.dataset.description='Year-end synthetic household and observed public catalog. Counts by collection are in fixtures/inventory.json.';
  bundle.dataset.sources[0].generation.parameters.clock=data.settled_at;
  bundle.dataset.expected_counts.records=records(data).length;
  const result=await infra.call('env.load_seed',{request_id:'load-year-end-'+version.epoch+'-'+version.revision,expected_version:version,
    virtual_now:data.settled_at,data,bundle,binding:require('../fixtures/binding.json'),policies:require('../fixtures/policies.json')});
  if(!['committed','ready'].includes(result.status))throw Error(JSON.stringify(result));
}
module.exports={load};
if(require.main===module){
  const [stateDir,run]=process.argv.slice(2);
  if(!stateDir||!run)throw Error('Usage: node load-year-end.cjs STATE_DIR RUN');
  const infra=new Client('signaldesk','infra',run,path.resolve(stateDir),'snapshot-loader',{registry:path.resolve(__dirname,'../registry.json')});
  (async()=>{try{await infra.initialize();await load(infra);console.log('Loaded SignalDesk at '+data.settled_at);}finally{await infra.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
}
