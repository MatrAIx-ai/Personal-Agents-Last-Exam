'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,load}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const start='2026-11-28T17:00:00Z',run='request-location-browser';
const boroughs=['BRONX','MANHATTAN','QUEENS','BROOKLYN','STATEN ISLAND'];
function hostUrl(host){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Web Host did not start')),15000);
  host.once('exit',code=>{clearTimeout(timer);reject(Error('Web Host exited '+code));});
  host.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_-]+/);if(match){clearTimeout(timer);resolve(match[0]);}});
 });
}
(async()=>{
 const f=session();let browser,host;
 try{
  const i=await f.make('infra',run),a=await f.make('agent',run);
  await load(i,start,data,bundle);
  const initial=await snap(i);
  host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
  const url=await hostUrl(host);
  const executablePath=process.env.CHROMIUM_PATH||(['/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>fs.existsSync(x)));
  browser=await chromium.launch(executablePath?{executablePath,chromiumSandbox:true}:{chromiumSandbox:true});
  const output=process.env.PALE_EVIDENCE_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'civic311-location-'));
  fs.mkdirSync(output,{recursive:true});
  const results=[];
  for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
   const page=await browser.newPage({viewport});const errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   page.on('requestfailed',r=>errors.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
   await page.goto(url);await page.locator('#app[data-ready=true]').waitFor();
   for(const [index,b] of boroughs.entries()){
    const match=accept(await business(a,'search_cases',{borough:b,limit:1})).items[0];
    assert.equal(match.borough,b);
    await page.goto(new URL('/#/request?request='+match.case_id,url).href);
    const loc=page.getByRole('region',{name:'Request location',exact:true});
    for(let k=0;k<2;k++){
     if(k)await page.reload();
     await loc.waitFor();
     const marker=loc.locator('.request-borough-marker');
     assert.equal(await marker.count(),1);
     assert.ok((await marker.getAttribute('class')).includes('borough-'+index));
     assert.ok(await loc.locator('img').evaluate(async im=>{await im.decode();return im.naturalWidth===960&&im.naturalHeight===1004}));
     assert.match(await loc.innerText(),/approximate area, not an exact address/);
     assert.match(await loc.innerText(),/© OpenStreetMap contributors/);
     assert.equal(await loc.locator('button,canvas').count(),0);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     const box=await loc.boundingBox(),feedback=await page.getByRole('region',{name:'Agency Feedback'}).boundingBox();
     assert.ok(box.y+box.height<=feedback.y);
    }
    results.push({viewport,borough:b,case_id:match.case_id,pass:true,reload:true});
    if(b==='QUEENS')await page.screenshot({path:path.join(output,'detail-'+viewport.width+'.png'),fullPage:true});
   }
   if(viewport.width===1280&&process.env.PALE_LAYOUT_FACTS){
    const matched=accept(await business(a,'read_case',{id:'R202608-06'})).item;
    assert.equal(matched.status,'closed');assert.equal(matched.descriptor,'Cave-in');
    await page.goto(new URL('/#/request?request='+matched.case_id,url).href);
    await page.getByRole('region',{name:'Request location',exact:true}).waitFor();
    await page.locator('.request-location img').evaluate(im=>im.decode());
    const facts=await page.evaluate('('+fs.readFileSync(process.env.PALE_LAYOUT_FACTS,'utf8')+')()');
    const shot='matched-closed-detail.png';
    await page.screenshot({path:path.join(output,shot),fullPage:true});
    fs.writeFileSync(path.join(output,'case-detail-facts.json'),JSON.stringify({...facts,title:await page.title(),url:'Local Web Host '+new URL(page.url()).hash,shot},null,2)+'\n');
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  const end=await snap(i);assert.deepEqual(end.snapshot.data,initial.snapshot.data);
  fs.writeFileSync(path.join(output,'location-browser.json'),JSON.stringify({status:'passed',chromium:browser.version(),start,results,readOnly:true},null,2)+'\n');
  console.log('PASS: all five borough maps, 2 viewports, reload and unchanged Core data.');
 }finally{await browser?.close();host?.kill();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
