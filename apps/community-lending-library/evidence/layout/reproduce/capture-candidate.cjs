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
 let host, browser, infra, agent;
 try{
  infra=new Client(APP,'infra',run,stateDir,run+'-infra',{registry:p.registry,initialProfile:'sandbox'});
  await infra.initialize();
  const before=await infra.call('env.snapshot');
  const load=await infra.call('env.load_seed',{data:evalData,binding:require(path.join(dir,'data/evaluation-binding-v1.json')),virtual_now:evalData.materialized_at,bundle:{...before.snapshot.resources.bundle,dataset:datasetFor(evalData)},expected_version:before.version,request_id:'load-layout'});
  assert.equal(load.status,'ready',JSON.stringify(load));
  host=await start({app:APP,registry:p.registry,run,stateDir,profile:'sandbox'});
  browser=await chromium.launch({chromiumSandbox:true,executablePath:process.env.CHROMIUM_PATH});
  console.log(browser.version());
  fs.mkdirSync(out,{recursive:true});
  agent=new Client(APP,'agent',run,stateDir,run+'-agent',{registry:p.registry});
  await agent.initialize();
  const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:1});
  const fail=[]; page.on('pageerror',e=>fail.push(e.message));page.on('console',m=>{if(m.type()==='error')fail.push(m.text())});
  page.on('request',r=>{if(new URL(r.url()).origin!==host.url)fail.push('Unexpected asset or external request');});
  const {execFileSync}=require('node:child_process');
  const js=execFileSync(process.env.PYTHON||'python3',['-c','from layout_facts import FACTS; print(FACTS)'],{encoding:'utf8',cwd:process.env.PALE_LAYOUT_DIR});
  const measure=async name=>{
   await page.evaluate('document.fonts.ready');
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   await page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
   assert.equal(await page.locator('.photo-credit').count(),name==='catalog-browse'?12:1);
   const f=await page.evaluate('('+js+')()'), shot='candidate-'+name+'.jpg';
   assert.equal(f.viewport,1280);
   await page.screenshot({path:path.join(out,shot),type:'jpeg',quality:70,fullPage:true,clip:{x:0,y:0,width:f.viewport,height:Math.min(2400,f.scroll_h)}});
   facts[name]={...f,url:'http://127.0.0.1/'+new URL(page.url()).hash,shot}; console.log(name,await page.getByRole('heading',{level:2}).innerText());
  };
  await page.goto(host.accessUrl);await page.locator('.result-bar').getByText('1–12 of 44 results').waitFor();
  await measure('catalog-browse');
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('2-in-1 Laser Tape Measure');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Open 2-in-1 Laser Tape Measure',exact:true}).click();
  await page.getByRole('table',{name:'Monthly availability'}).waitFor();
  await measure('item-availability');
  const snapBefore=await infra.call('env.snapshot');
  const items=(await agent.call(APP+'.search_items',{})).items;
  assert.equal(items.length,44);
  const counts=new Map();
  const back=page.getByRole('button',{name:'Back to catalog',exact:true});
  await back.click();
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByText('1–12 of 44 results',{exact:true}).waitFor();
  await page.getByLabel('Results per page').selectOption('48');
  for(const {id,name} of items){
   await page.getByText('1–44 of 44 results',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Open '+name,exact:true}).click();
   await page.getByRole('heading',{name,level:2,exact:true}).waitFor();
   const {item,copies}=await agent.call(APP+'.get_item',{item_id:id});
   const n=copies.filter(c=>c.status==='available').length;
   assert.equal(item.available,n);assert.equal(item.name,name);
   const expected=n===1?'1 copy currently available.':n+' copies currently available.';
   const actual=await page.locator('.availability-calendar p').last().innerText();
   assert.equal(actual,expected,id);
   assert.equal(await page.locator('.item-media img').getAttribute('src'),'/photos/'+id.toLowerCase()+'.jpg');
   assert.equal(await page.locator('.item-summary p').innerText(),item.description);
   await page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
   assert.doesNotMatch(await page.locator('body').innerText(),/Not listed|\b(?:fictional|simulated|demonstration)\b/i);
   counts.set(n,(counts.get(n)||0)+1);
   if(['I6','I26','I29','I37'].includes(id)){
    await page.screenshot({path:path.join(out,'photo-detail-'+id.toLowerCase()+'.png'),fullPage:true});
   }
   console.log(id,name,actual);
   await back.click();
  }
  assert.ok(counts.has(0)&&counts.has(1)&&[...counts.keys()].some(n=>n>1));
  console.log('Availability coverage (copies: items)',JSON.stringify(Object.fromEntries(counts)));
  const finish=await infra.call('env.snapshot');
  assert.deepEqual(finish.version,snapBefore.version);
  assert.deepEqual(finish.snapshot.data,snapBefore.snapshot.data);
  assert.deepEqual(fail,[]);
  fs.writeFileSync(path.join(out,'candidate.json'),JSON.stringify(facts,null,2)+'\n');
 }finally{await browser?.close();await host?.close();await agent?.close();await infra?.close();p.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
