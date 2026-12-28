'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{launch}=require('../examples/web-demo.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-photos-')),reports=[];let browser,host;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const sources=require('../dataset/photos/licensed.json');
  const all=Object.keys(sources).sort();
  assert.equal(new Set(all).size,48);
  let previous;
  for(const itemId of all){
   const ref=sources[itemId];
   const persona=itemId.split('-')[0],itemNumber=itemId.split('-').at(-1);
   if(persona!==previous){
     if(host)await host.close();
     host=await launch({stateDir:dir,run:'photos-'+persona,persona});previous=persona;
   }
   const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
   await page.goto(host.accessUrl);await page.locator('.repair-card').first().waitFor();
   const job=(await host.client.call('mendline.jobs.list')).jobs.find(j=>j.item_id===itemId);assert.ok(job);
   await page.goto(host.url+'/?view=item&job='+job.id);
   const img=page.locator('img[data-view="textile"]');await img.waitFor();
   await page.waitForFunction(()=>document.querySelector('img[data-view="textile"]')?.naturalWidth>0);
   const caption=await page.locator('figcaption').innerText();
   assert.ok(ref);
     assert.ok(caption.includes(ref.photo.author)&&caption.includes(ref.photo.license));
     await page.getByRole('button',{name:'View detail photo'}).click();
     await page.waitForFunction(()=>document.querySelector('img[data-view="detail"]')?.naturalWidth>0);
     assert.ok((await page.locator('img[data-view="detail"]').getAttribute('alt')).includes(ref.locator.author));

   const bodyText=await page.locator('.detail').innerText();assert.ok(!bodyText.includes('Supplier replacement for '));
   assert.ok(!bodyText.includes(persona+'-part-'+itemNumber),'Internal part ID should not be the default customer label');
   const identities=page.locator('.part-identities');await identities.locator('summary').click();
   assert.ok((await identities.innerText()).includes(persona+'-part-'+itemNumber),'Stable IDs must remain available for scope comparison');
   await identities.locator('summary').click();

   const size=await img.evaluate(e=>({width:e.naturalWidth,height:e.naturalHeight}));
   for(const width of [390,1440]){await page.setViewportSize({width,height:1000});assert.ok(await img.isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
   if(process.env.PALE_MENDLINE_PHOTO_SCREENSHOTS){fs.mkdirSync(process.env.PALE_MENDLINE_PHOTO_SCREENSHOTS,{recursive:true});await page.locator('figcaption').first().scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.PALE_MENDLINE_PHOTO_SCREENSHOTS,itemId+'.png'),fullPage:false});}
   await page.reload();await img.waitFor();await page.waitForFunction(()=>document.querySelector('img[data-view="textile"]')?.naturalWidth>0);assert.deepEqual(errors,[]);
   reports.push({persona,item_id:job.item_id,decoded:size,automatic_display:true,readable_part_labels_and_expandable_ids:true,licensed_pair:!!ref,mobile_and_desktop_no_overflow:true,reload:true,browser_errors:errors});
   await context.close();
  }
  return {passed:true,browser:browser.version(),reports};
 }finally{if(host)await host.close();if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
