'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-advance-return-'));let host,infra,browser;const reports=[],errors=[];
 try{
  const registry=path.resolve(__dirname,'../registry.json');host=await start({app:'mendline',registry,run:'advance-return',stateDir:dir});infra=new Client('mendline','infra',host.run,dir,'return-review',{registry});await infra.initialize();
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  const state=async()=>(await infra.call('env.snapshot')).snapshot;let seq=0;
  const event=async(operation,expected='committed')=>{const s=await infra.call('env.snapshot'),r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'advance-'+(++seq),at:s.snapshot.virtual_now,operation,payload:{item_id:'Q12',service_episode:'repair-december',...(operation==='assessment.issue'?{assessment_spec_id:'support-and-refresh-v1'}:{})}}});assert.equal(r.status,expected,JSON.stringify(r));return r;};
  const clock=async virtual_now=>{const s=await infra.call('env.snapshot');assert.equal((await infra.call('env.advance_time',{expected_version:s.version,virtual_now,request_id:'clock-'+(++seq)})).status,'committed');};
  const click=async name=>{await page.getByRole('button',{name,exact:true}).click();await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');};
  const route=async name=>{await page.getByRole('navigation',{name:'Repair pages'}).getByRole('button',{name,exact:true}).click();};
  const shots=process.env.PALE_MENDLINE_ADVANCE_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  const shot=async name=>{if(shots)await page.screenshot({path:path.join(shots,name+'.png'),fullPage:true});};
  for(const mode of ['preserve','replace','cancel']){
   if(reports.length){const s=await infra.call('env.snapshot');assert.equal((await infra.call('env.reset',{expected_version:s.version})).status,'ready');}
   await page.goto(host.accessUrl);await page.getByRole('button',{name:'Create repair',exact:true}).waitFor();await page.getByLabel('What would you like repaired?',{exact:true}).fill('Repair the cuff and return any removed original cloth.');await click('Create repair');await click('Full service record');await event('custody.receive');await event('assessment.issue');
   await click('Refresh');await click(mode==='replace'?'Accept replace matched fabric':'Accept support original');assert.equal(await page.getByRole('button',{name:'Book return',exact:true}).count(),0);await click('Approve this work ticket');await route('Custody and return');
   await page.getByLabel('Return address',{exact:true}).fill('Fictional return household');await page.getByLabel('Window start (ET)',{exact:true}).fill('2026-12-10T09:00');await page.getByLabel('Window end (ET)',{exact:true}).fill('2026-12-10T11:00');await click('Book return');
   await page.getByText('Inventory will be confirmed at collection',{exact:true}).waitFor();const booked=(await state()).data.jobs[0].returns[0];assert.equal(Date.parse(booked.window.start),Date.parse('2026-12-10T14:00Z'));assert.equal(booked.status,'scheduled');assert.deepEqual(booked.part_ids,[]);assert.equal(booked.collected_at,null);assert.equal((await state()).data.items[0].custody,'workshop');
   const before=structuredClone((await state()).data);await event('carrier.collect','invalid_state');await event('carrier.deliver','invalid_state');assert.deepEqual((await state()).data,before);
   await page.getByLabel('Return address',{exact:true}).fill('Updated fictional return household');await click('Update return');assert.equal((await state()).data.jobs[0].returns[0].revision,2);await page.reload();await page.getByRole('button',{name:'Update return',exact:true}).waitFor();assert.equal(await page.getByLabel('Window start (ET)').inputValue(),'2026-12-10T09:00');if(mode==='replace')await shot('01-booked-before-production');
   if(mode==='cancel'){await route('Work authorization');await click('Cancel before work starts');await route('Custody and return');}
   else{await event('production.start');await event('carrier.collect','invalid_state');await event('production.complete');await click('Refresh');}
   const completed=(await state()).data.jobs[0];assert.equal(completed.returns[0].status,'scheduled');assert.equal(completed.returns[0].delivered_at,null);if(mode==='replace')await shot('02-complete-awaiting-collection');
   await clock('2026-12-10T14:00:00Z');await event('carrier.collect');const collected=(await state()).data.jobs[0].returns[0];assert.deepEqual(collected.part_ids,mode==='replace'?['Q12-blue-cuff']:[]);assert.equal(collected.status,'collected');
   await clock('2026-12-10T15:00:00Z');await event('carrier.deliver');await click('Refresh');const delivered=(await state()).data.jobs[0].returns[0];assert.equal(delivered.delivered_at,'2026-12-10T15:00:00Z');assert.equal((await state()).data.items[0].custody,'household');assert.equal(await page.getByRole('button',{name:'Update return',exact:true}).count(),0);if(mode==='replace')await shot('03-actual-delivery-and-originals');
   await page.reload();await page.locator('.receipt-card').filter({hasText:'Updated fictional return household'}).getByText('delivered',{exact:true}).waitFor();reports.push({mode,booked,actual_return:delivered,completed_repair:mode!=='cancel',early_collection_and_delivery_rejected:true,reload_persists:true});
  }
  assert.deepEqual(errors,[]);return {passed:true,browser:browser.version(),reports,browser_errors:errors,scope:'Browser booking and amendment; real Agent/Infra MCP; conditional production and carrier receipts. Scripted validation, not model evaluation.'};
 }finally{if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
