'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {launch}=require('../examples/web-demo.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-pages-'));let host,browser;
 const checks=[],errors=[];
 try{
  host=await launch({stateDir:dir,run:'routes'});
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  await page.goto(host.accessUrl);await page.getByRole('heading',{name:'Your repairs',exact:true}).last().waitFor();
  await page.locator('.repair-card').first().waitFor();assert.equal(await page.locator('.repair-card').count(),32);checks.push('default startup loads 30 historical and two current jobs');
  const records=page.locator('.records'),links=records.locator('.record-link');
  assert.equal(await links.count(),32);
  const labels=await links.allTextContents();assert.equal(new Set(labels).size,32);
  assert.ok(labels.every(label=>label.includes('Repair #')&&label.includes('Requested ')));
  const sourceJobs=(await host.client.call('mendline.jobs.list')).jobs;
  const listedIds=await links.evaluateAll(nodes=>nodes.map(n=>n.dataset.jobId));
  const dates=listedIds.map(id=>Date.parse(sourceJobs.find(j=>j.id===id).history[0].at));
  assert.ok(dates.every((date,index)=>index===0||dates[index-1]>=date));
  await page.getByLabel('Find a repair in the sidebar').fill('quilt');
  const quiltVisits=sourceJobs.filter(j=>j.item_id==='ruth-item-1').map(j=>j.id);
  const quiltMatches=await links.evaluateAll(nodes=>nodes.map(n=>n.dataset.jobId));
  assert.ok(quiltVisits.length>1&&quiltVisits.every(id=>quiltMatches.includes(id)));assert.ok(quiltMatches.length<sourceJobs.length);
  const chosen=links.filter({hasText:'Work-shirt quilt'}).first();
  const target=await chosen.getAttribute('data-job-id');const reference=await chosen.locator('span').first().innerText();
  await chosen.focus();await page.keyboard.press('Enter');
  await page.locator('.repair-heading').waitFor();assert.equal(new URL(page.url()).searchParams.get('job'),target);
  assert.ok((await page.locator('.repair-heading').innerText()).includes(reference.split(' · ')[0]));
  assert.equal(await page.getByLabel('Find a repair in the sidebar').inputValue(),'quilt');
  assert.equal(await records.locator('[aria-current=page]').getAttribute('data-job-id'),target);
  const listShots=process.env.PALE_MENDLINE_LIST_SCREENSHOTS;if(listShots)fs.mkdirSync(listShots,{recursive:true});
  for(const width of [390,768,1440]){
    const captureContext=await browser.newContext({viewport:{width,height:1000},storageState:await context.storageState()}),capture=await captureContext.newPage();
    try{capture.setDefaultTimeout(8000);await capture.goto(page.url());await capture.locator('.repair-heading').waitFor();if(width===390){
      assert.ok((await capture.locator('.repair-heading').boundingBox()).y<350);
      assert.equal(await capture.locator('.records').isVisible(),false);
      await capture.getByRole('button',{name:'Find a repair',exact:true}).click();
    }
    await capture.getByLabel('Find a repair in the sidebar').fill('quilt');assert.ok(await capture.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(listShots)await capture.screenshot({path:path.join(listShots,'repair-navigation-'+width+'.png'),fullPage:false});}finally{await captureContext.close();}
  }
  await page.getByLabel('Find a repair in the sidebar').fill('no-such-repair');assert.equal(await links.count(),0);await records.getByText('No repairs match. Clear the search or change the status.').waitFor();
  await page.getByLabel('Find a repair in the sidebar').fill('');await page.getByLabel('Repair status',{exact:true}).selectOption('cancelled');
  assert.equal(await links.count(),sourceJobs.filter(j=>j.status==='cancelled').length);
  await page.getByLabel('Repair status',{exact:true}).selectOption('all');
  await page.getByLabel('Find a repair in the sidebar').fill(reference.split(' · ')[0]);assert.equal(await links.count(),1);
  assert.equal(await links.first().getAttribute('data-job-id'),target);
  await page.getByLabel('Find a repair in the sidebar').fill('');
  await page.getByRole('button',{name:'All repairs',exact:true}).click();
  assert.match(await page.locator('.repair-card').first().innerText(),/032/);
  await page.getByLabel('Search repairs').fill(reference.split(' · ')[0]);assert.equal(await page.locator('.repair-card').count(),1);
  await page.getByRole('button',{name:'Open repair',exact:true}).click();await page.goBack();
  assert.equal(await page.getByLabel('Search repairs').inputValue(),reference.split(' · ')[0]);
  const missing=await context.newPage();await missing.goto(host.url+'/?view=quotes&job=job-77');await missing.getByText('Repair not found',{exact:true}).waitFor();await missing.close();
  checks.push('32 sidebar records have distinct reference/date labels; newest order, textile/reference search, status filter, empty recovery, keyboard selection, selected state and responsive layouts verified');
  await page.getByLabel('Search repairs').fill('quilt');assert.ok(await page.locator('.repair-card').count()>0);assert.ok(await page.locator('.repair-card').count()<30);
  await page.getByLabel('Search repairs').fill('no-such-textile');await page.getByText('No repairs match these filters.').waitFor();
  await page.getByLabel('Search repairs').fill('');await page.getByLabel('Status',{exact:true}).selectOption('closed');assert.equal(await page.locator('.repair-card').count(),20);
  await page.getByLabel('Sort',{exact:true}).selectOption('oldest');const oldest=await page.locator('.repair-card').first().innerText();await page.getByLabel('Sort',{exact:true}).selectOption('newest');assert.notEqual(await page.locator('.repair-card').first().innerText(),oldest);checks.push('search, empty result, status filter and date sort change visible records');
  await page.getByRole('button',{name:'Open repair',exact:true}).first().click();const job=new URL(page.url()).searchParams.get('job');assert.ok(job);
  const pages=[['item','Item details','1. Item and original parts'],['quotes','Quotes','3. Quotes'],['ticket','Work authorization','4. Work authorization'],['returns','Custody and return','5. Custody and return'],['invoices','Invoices and claims','6. Invoices and material claims']];
  for(const [route,label,heading] of pages){
   await page.getByRole('navigation',{name:'Repair pages'}).getByRole('button',{name:label,exact:true}).click();assert.equal(new URL(page.url()).searchParams.get('view'),route);
   await page.getByRole('heading',{name:heading,exact:true}).waitFor();await page.reload();await page.getByRole('heading',{name:heading,exact:true}).waitFor();
   const direct=await page.context().newPage();await direct.goto(host.url+'/?view='+route+'&job='+encodeURIComponent(job));await direct.getByRole('heading',{name:heading,exact:true}).waitFor();await direct.close();
  }
  await page.goBack();await page.getByRole('heading',{name:'5. Custody and return',exact:true}).waitFor();await page.goForward();await page.getByRole('heading',{name:'6. Invoices and material claims',exact:true}).waitFor();checks.push('five workflow routes support navigation, direct visits, reload and back/forward');
  await page.getByRole('button',{name:'Your textiles',exact:true}).click();assert.equal(await page.locator('.textile-grid > section').count(),12);
  await page.getByRole('button',{name:'Start a repair',exact:true}).click();await page.getByRole('button',{name:'Create repair',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'Create repair',exact:true}).waitFor();checks.push('textile catalog and intake have independent reachable pages');
  const textiles=(await host.client.call('mendline.item.list')).items;
  assert.equal(await page.locator('.records').isVisible(),false);
  for(const item of textiles){
    const selector=page.getByLabel('Textile',{exact:true});
    await selector.focus();
    await selector.selectOption(item.id);
    assert.ok(await selector.evaluate(e=>document.activeElement===e),'changed textile lost keyboard focus');
    const facts=await page.locator('.saved-field strong').allTextContents();
    const active=sourceJobs.filter(j=>j.item_id===item.id&&!['closed','cancelled'].includes(j.status));
    assert.deepEqual(facts.slice(0,3),[item.owner_kind==='organization'?'Rental organization':'Your household',
      item.custody.replaceAll('_',' ').replaceAll('-',' '),String(item.parts.filter(p=>p.state==='attached').length)]);
    assert.equal(facts[3]==='None',active.length===0);
    for(const j of active)assert.ok(facts[3].includes('#'+j.id.split('-').at(-1).padStart(3,'0')));
  }
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'intake overflow at '+width);
    assert.ok(await page.getByRole('button',{name:'All repairs',exact:true}).isVisible());
  }
  checks.push('intake tracks each saved textile, attached parts, custody and open repairs at three widths');
  await page.getByRole('button',{name:'All repairs',exact:true}).click();
  const shots=process.env.PALE_MENDLINE_ROUTE_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const width of [390,768,1440]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width);if(shots)await page.screenshot({path:path.join(shots,'repairs-'+width+'.png'),fullPage:true});}
  checks.push('repair list fits mobile, tablet and desktop');
  const photoJob=(await host.client.call('mendline.jobs.list')).jobs.find(j=>j.item_id==='ruth-item-1');
  await page.goto(host.url+'/?view=item&job='+photoJob.id);
  await page.waitForFunction(()=>document.querySelector('img[alt*="Textile illustration"]')?.naturalWidth===1536);
  assert.ok((await page.locator('figcaption').innerText()).includes('Initial condition only'));
  for(const width of [390,1440]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await page.screenshot({path:path.join(shots,'synthetic-quilt-'+width+'.png'),fullPage:true});}
  checks.push('authorized JPEG damage image loads automatically, is labeled synthetic initial condition and fits mobile/desktop');assert.deepEqual(errors,[]);
  await host.close();host=await launch({stateDir:dir,run:'routes'});assert.equal((await host.client.call('mendline.jobs.list')).jobs.length,32);checks.push('launcher restart preserves existing historical run');
  return {passed:true,browser:browser.version(),checks,browser_errors:errors};
 }finally{if(browser)await browser.close();if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
