'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE);
const rt=process.env.PALE_RUNTIME_ROOT, {prepare}=require(path.join(rt,'prepare.cjs')), {start}=require(path.join(rt,'web/server.cjs')), {Client}=require(path.join(rt,'client.cjs'));
const dir=path.resolve(__dirname,'../../..'),out=process.env.PALE_LENDING_LAYOUT_DIR||path.join(dir,'evidence/layout');
const APP='community-lending-library', run='lending-public-layout';
const {datasetFor}=require(path.join(dir,'data/provenance.cjs'));
const evalData=require(path.join(dir,'data/evaluation-v1.json'));
async function main(){
 const p=prepare(dir), stateDir=p.root+'/layout', facts={};
 let host, browser, infra;
 try{
  infra=new Client(APP,'infra',run,stateDir,run+'-infra',{registry:p.registry,initialProfile:'sandbox'});
  await infra.initialize();
  const before=await infra.call('env.snapshot');
  const load=await infra.call('env.load_seed',{data:evalData,binding:require(path.join(dir,'data/evaluation-binding-v1.json')),virtual_now:evalData.materialized_at,bundle:{...before.snapshot.resources.bundle,dataset:datasetFor(evalData)},expected_version:before.version,request_id:'load-layout'});
  assert.equal(load.status,'ready',JSON.stringify(load));
  host=await start({app:APP,registry:p.registry,run,stateDir,profile:'sandbox'});
  browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM_PATH});
  console.log(browser.version());
  const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:1});
  const fail=[]; page.on('pageerror',e=>fail.push(e.message));page.on('console',m=>{if(m.type()==='error')fail.push(m.text())});
  const {execFileSync}=require('node:child_process');
  const js=execFileSync(process.env.PYTHON||'python3',['-c','from layout_facts import FACTS; print(FACTS)'],{encoding:'utf8',cwd:process.env.PALE_LAYOUT_DIR});
  const measure=async name=>{
   await page.evaluate('document.fonts.ready');
   await page.evaluate(async()=>{const photos=[...document.querySelectorAll('img.cover')];await Promise.all(photos.map(i=>i.decode()));if(!photos.length||photos.some(i=>i.naturalWidth<1))throw Error('Catalog photos did not decode');});
   const f=await page.evaluate('('+js+')()'), shot='candidate-'+name+'.jpg';
   assert.equal(f.viewport,1280);
   await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:70,fullPage:true,clip:{x:0,y:0,width:f.viewport,height:Math.min(2400,f.scroll_h)}});
   facts[name]={...f,url:'http://127.0.0.1/'+new URL(page.url()).hash,shot}; console.log(name,await page.getByRole('heading',{level:2}).innerText());
  };
  await page.goto(host.accessUrl);await page.locator('.result-bar').getByText('1–12 of 44 results').waitFor();
  await measure('catalog-browse');
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('Measuring tape');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Open Measuring tape',exact:true}).click();
  await page.getByRole('table',{name:'Monthly availability'}).waitFor();
  await measure('item-availability');
  const snapBefore=await infra.call('env.snapshot');
  const assets=require(path.join(dir,'gui/photos/credits.json'));
  const search=page.getByRole('searchbox',{name:'Search catalog'});
  for(const itemID of ['I6','I26','I29','I37']){
   const rec=assets.find(a=>a.item_id===itemID);
   const back=page.getByRole('button',{name:'Back to catalog',exact:true});
   await back.click(); await search.fill(rec.catalog_title);
   await page.getByRole('button',{name:'Search',exact:true}).click();
   await page.getByRole('button',{name:'Open '+rec.catalog_title,exact:true}).click();
   await page.getByRole('heading',{name:rec.catalog_title,level:2}).waitFor();
   const cover=page.locator('.item-media img.cover');
   await cover.evaluate(img=>img.decode());
   assert.equal(new URL(await cover.evaluate(img=>img.src)).pathname,'/'+rec.file);
   assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:fictional|simulated|demonstration)\b/i);
   await page.screenshot({path:path.join(out,'photo-detail-'+itemID.toLowerCase()+'.png')});
   console.log('Open item detail: '+itemID+' '+rec.catalog_title+' '+rec.sha256);
  }
  const finish=await infra.call('env.snapshot');
  assert.deepEqual(finish.version,snapBefore.version);
  assert.deepEqual(finish.snapshot.data,snapBefore.snapshot.data);
  assert.deepEqual(fail,[]);
  fs.writeFileSync(path.join(out,'candidate.json'),JSON.stringify(facts,null,2)+'\n');
 }finally{await browser?.close();await host?.close();await infra?.close();p.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
