'use strict';
// Serve HarvestShare GUI over Core state from dataset/seeds/farm-001.json for
// layout measurement / manual review. Prints ACCESS_URL and BASE_URL.
// Usage: node scripts/serve-evidence.cjs
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const {start}=require(path.join(root,'runtime/web/server.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function chromeBin(){
  const cache=path.join(os.homedir(),'.cache','ms-playwright');
  const bins=fs.existsSync(cache)?fs.readdirSync(cache).sort().reverse()
    .flatMap(d=>[path.join(cache,d,'chrome-linux','chrome'),path.join(cache,d,'chrome-linux','headless_shell')]):[];
  const candidates=[process.env.CHROME_BIN,...bins,'google-chrome','chromium','chromium-browser'].filter(Boolean);
  for(const c of candidates){if(c.includes('/')?fs.existsSync(c):spawnSync('which',[c]).status===0)return c;}
  throw Error('No Chrome/Chromium found; set CHROME_BIN');
}
async function seedState(registry,stateDir,run){
  const clients=[];
  const make=async(role,name,options={})=>{const c=new Client('harvestshare',role,run,stateDir,name,{registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
  try{
    const infra=await make('infra','harvestshare-gui-infra',{initialProfile:'sandbox'});
    const seed=readJson(path.join(appDir,'dataset/seeds/farm-001.json'));
    const binding={people:[{person_id:seed.owner_person_id,name:'Maya Alvarez'}],
      accounts:[{app_id:'harvestshare',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
      objects:{shares:seed.shares.map(s=>s.id),boxes:seed.boxes.map(b=>b.id)}};
    const policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
    dataset.expected_counts={records:['categories','products','share_options','pickup_sites','households','shares','boxes','addon_orders','credits','notifications'].reduce((n,k)=>n+seed[k].length,0),assets:24};
    const catalog=readJson(path.join(appDir,'contribution/assets.catalog.json'));
    const blobs={};
    for(const a of catalog.assets)blobs[a.asset_id]=fs.readFileSync(path.join(appDir,a.storage.path)).toString('base64');
    const bundle={dataset,catalog,blobs};
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-farm-001',data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
  }finally{await Promise.allSettled(clients.map(c=>c.close()));}
}
async function main(){
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  const stateDir=path.join(prepared.root,'state'),run='harvestshare-layout-evidence';
  await seedState(prepared.registry,stateDir,run);
  const host=await start({app:'harvestshare',registry:prepared.registry,run,stateDir,profile:'sandbox'});
  console.log('ACCESS_URL='+host.accessUrl);
  console.log('BASE_URL='+host.accessUrl.split('#')[0]);
  process.on('SIGTERM',async()=>{await host.close();prepared.cleanup();process.exit(0);});
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
