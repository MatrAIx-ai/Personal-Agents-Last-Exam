'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const root=path.resolve(__dirname,'../../..');
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-browser-'));
  let browser,host,infra;
  try{
    browser=await chromium.launch({headless:true,...(process.env.PALE_BROWSER_EXECUTABLE?{executablePath:process.env.PALE_BROWSER_EXECUTABLE}:{})});
    host=await start({app:'mendline',registry:path.join(root,'apps/mendline/registry.json'),run:'mendline-ui',stateDir:dir});
    infra=new Client('mendline','infra',host.run,dir,'ui-inspector',{registry:host.registry});await infra.initialize();
    const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
    await page.goto(host.accessUrl);await page.getByRole('button',{name:'Create repair',exact:true}).waitFor();
    const done=()=>page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
    const click=async name=>{await page.getByRole('button',{name,exact:true}).click();await done();};
    const state=async()=>(await infra.call('env.snapshot')).snapshot;
    let seq=0;const event=async(operation,payload={})=>{const s=await infra.call('env.snapshot');const r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'browser-'+(++seq),at:'2026-12-03T09:00:00-05:00',operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}});assert.equal(r.status,'committed',JSON.stringify(r));};
    await page.getByLabel('What would you like repaired?',{exact:true}).fill('Preserve the original cuff <img src=x onerror="window.injected=true">');
    await click('Create repair');assert.equal((await state()).data.jobs.length,1);
    await page.getByLabel('Repair request',{exact:true}).fill('Stale browser overwrite');
    const current=await infra.call('env.snapshot');
    const concurrent=await host.client.call('mendline.intake.update',{job_id:current.snapshot.data.jobs[0].id,brief:'Concurrent update <img src=x onerror="window.injected=true">',expected_version:current.version,request_id:'concurrent-edit'});assert.equal(concurrent.status,'committed');
    await click('Update request');assert.equal((await state()).data.jobs[0].brief,'Concurrent update <img src=x onerror="window.injected=true">');await page.locator('#status[role=alert]').waitFor();
    await event('custody.receive');await event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});await click('Refresh');
    await click('Accept support original');assert.equal((await state()).data.jobs[0].ticket.status,'draft');
    await click('Approve this work ticket');assert.equal((await state()).data.jobs[0].status,'approved');
    await page.reload();await page.getByRole('button',{name:'Hold work',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>Boolean(window.injected)),false);
    await click('Hold work');assert.equal((await state()).data.jobs[0].status,'held');
    await click('Approve this work ticket');await event('production.start');await click('Refresh');await click('Pause work in progress');assert.equal((await state()).data.jobs[0].status,'production_held');
    await click('Resume approved work');assert.equal((await state()).data.jobs[0].status,'in_production');await event('production.complete');await click('Refresh');
    await page.getByLabel('Return address',{exact:true}).fill('Synthetic household');await page.getByLabel('Window start (ISO time with offset)',{exact:true}).fill('2026-12-09T09:00:00-05:00');await page.getByLabel('Window end (ISO time with offset)',{exact:true}).fill('2026-12-09T11:00:00-05:00');await click('Book return');
    assert.equal((await state()).data.jobs[0].returns[0].status,'ready');
    await page.getByLabel('Return address',{exact:true}).fill('Updated synthetic household');await click('Update return');assert.equal((await state()).data.jobs[0].returns[0].address,'Updated synthetic household');
    await page.getByLabel('What is missing?',{exact:true}).fill('Please confirm the original cuff is back.');await click('Open material claim');
    await event('carrier.collect');await event('carrier.deliver');await event('case.resolve',{resolution_spec_id:'locate-held-originals'});await click('Refresh');await click('Close resolved claim');
    assert.equal((await state()).data.jobs[0].cases[0].status,'closed');
    await page.getByLabel('What is still missing?',{exact:true}).fill('Please investigate again.');await click('Reopen claim');assert.equal((await state()).data.jobs[0].cases[0].cycle,2);
    await page.reload();await page.getByRole('heading',{name:'6. Invoices and material claims',exact:true}).waitFor();assert.equal(errors.length,0,errors.join('\n'));
    const screenshot=process.env.PALE_MENDLINE_SCREENSHOT;if(screenshot)await page.screenshot({path:screenshot,fullPage:true});
    return {passed:true,browser:browser.version(),checks:['browser intake persists','concurrent MCP edit rejects stale browser overwrite','quote acceptance creates draft','approval and hold use exact revisions','after-start pause and resume persist','reload retains state','untrusted request text does not execute','return booking and amendment persist','case close and reopen persist','no browser exceptions']};
  }finally{await infra?.close();await host?.close();await browser?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
