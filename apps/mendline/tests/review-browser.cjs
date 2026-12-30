'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-review-'));
 let browser,host,infra;
 try{
  host=await start({app:'mendline',registry:path.resolve(__dirname,'../../../mendline.registry.json'),run:'review',stateDir:dir});
  infra=new Client('mendline','infra',host.run,dir,'review',{registry:host.registry});await infra.initialize();
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.accessUrl);
  const click=async name=>{
   await page.getByRole('button',{name,exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
  };
  const icon=await page.request.get(host.url+'/favicon.svg');
  assert.equal(icon.status(),200);assert.match(icon.headers()['content-type'],/image\/svg/);
  await click('New repair');
  for(const width of [1280,390]){
   await page.setViewportSize({width,height:844});
   for(const name of ['Requests','My quotes','Appointments','My invoices','Refresh','New repair'])
    assert(await page.getByRole('button',{name,exact:true}).isVisible(),name);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const field=page.getByLabel('What would you like repaired?',{exact:true});
  await field.fill('   ');await click('Create repair');assert.match(await page.locator('#status').innerText(),/Describe/);
  const brief='Keep the cuff.\nPreserve the stitches.';
  await field.fill(brief);
  await page.getByLabel('Damage photo (optional)').setInputFiles(path.join(__dirname,'../assets/Q12-photo.jpg'));
  const preview=page.getByAltText('Damage photo preview');await preview.waitFor();
  await click('All repairs');await page.goBack();await preview.waitFor();assert.equal(await field.inputValue(),brief);
  const s=await infra.call('env.snapshot');
  const changed=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'before-submit',at:s.snapshot.virtual_now,operation:'custody.collect',payload:{item_id:'Q12',service_episode:'repair-december'}}});
  assert.equal(changed.status,'committed',changed.message);
  await click('Create repair');assert.match(await page.locator('#status').innerText(),/try again/);
  assert.equal(await field.inputValue(),brief);await preview.waitFor();
  assert(await page.locator('#status').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight));
  await click('Create repair');await page.locator('.repair-heading').waitFor();
  const jobs=(await infra.call('env.snapshot')).snapshot.data.jobs;
  assert.equal(jobs.length,1);assert(jobs[0].damage_asset_id);assert(jobs[0].brief.endsWith(brief));
  await click('Item details');assert.equal(await page.locator('#status').innerText(),'');
  assert((await page.getByLabel('Repair request',{exact:true}).inputValue()).endsWith(brief));
  assert.deepEqual(errors,[]);
  console.log('PASS icon, desktop and mobile navigation, whitespace, back, photo, stale retry and multiline request');
 }finally{
  await browser?.close();await infra?.close();await host?.close();fs.rmSync(dir,{recursive:true,force:true});
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
