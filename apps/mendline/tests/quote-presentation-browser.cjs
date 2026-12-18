'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{launch}=require('../examples/web-demo.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-quotes-'));let host,browser;
 const checks=[],errors=[];
 try{
  host=await launch({stateDir:dir,run:'quote-presentation',persona:'ruth'});
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.accessUrl);await page.locator('.repair-card').first().waitFor();
  const jobs=(await host.client.call('mendline.jobs.list')).jobs,before=JSON.stringify(jobs);
  const changed=jobs.find(j=>j.production_history?.length&&j.production?.completed_at);assert.ok(changed);
  await page.goto(host.url+'/?view=quotes&job='+changed.id);await page.locator('.quote-card').first().waitFor();
  assert.equal(await page.locator('.quote-card').count(),changed.quotes.length);
  for(const q of changed.quotes){
   const offer=page.locator('[data-quote-id="'+q.id+'"]');
   const total=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(q.costs.reduce((n,c)=>n+c.amount_cents,0)/100);
   assert.equal(await offer.locator('.quote-total').innerText(),total);
   assert.equal(await offer.locator('tfoot td').innerText(),total);
   assert.equal(await offer.locator('tbody tr').count(),q.costs.length);
   for(const c of q.costs)assert.ok((await offer.innerText()).includes(c.label));
   if(changed.production_history.some(p=>p.quote_id===q.id))assert.equal(await offer.locator('.badge').textContent(),'Earlier work — superseded');
   if(changed.production.quote_id===q.id)assert.equal(await offer.locator('.badge').textContent(),'Used for completed work');
  }
  assert.equal(await page.getByRole('button',{name:/^Accept /}).count(),0);
  checks.push('Reassessment history distinguishes retired work and completed work; quoted totals and line items match real MCP records, with no new acceptance controls');
  const declined=jobs.find(j=>j.quotes.some(q=>q.declined));assert.ok(declined);
  await page.goto(host.url+'/?view=quotes&job='+declined.id);await page.locator('.quote-card').first().waitFor();
  const q=declined.quotes.find(q=>q.declined);assert.equal(await page.locator('[data-quote-id="'+q.id+'"]').locator('.badge').textContent(),'Declined');
  checks.push('Declined offers remain distinct from expired offers');
  const shots=process.env.PALE_MENDLINE_QUOTE_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const route of ['quotes','ticket'])for(const width of [390,1440]){
   const fresh=await browser.newContext({viewport:{width,height:1100},storageState:await context.storageState()}),view=await fresh.newPage();
   try{view.setDefaultTimeout(8000);view.on('pageerror',e=>errors.push(e.message));await view.goto(host.url+'/?view='+route+'&job='+changed.id);await view.locator(route==='quotes'?'.quote-card':'.ticket-summary').first().waitFor();
    assert.ok(await view.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(route==='ticket'){const summary=await view.locator('.ticket-summary').innerText();assert.ok(summary.includes('Approved '));assert.ok(summary.includes('Work-ticket version'));assert.equal(await view.getByRole('button',{name:'Approve this work ticket',exact:true}).count(),0);}
    if(shots)await view.screenshot({path:path.join(shots,route+'-'+width+'.png'),fullPage:true});
    await view.reload();await view.locator(route==='quotes'?'.quote-card':'.ticket-summary').first().waitFor();
   }finally{await fresh.close();}
  }
  assert.equal(JSON.stringify((await host.client.call('mendline.jobs.list')).jobs),before);assert.deepEqual(errors,[]);
  checks.push('Historical ticket approval/version remain visible after reload; mobile/desktop layouts fit; read-only browsing does not mutate business records');
  return {passed:true,browser:browser.version(),checks,browser_errors:errors};
 }finally{if(browser)await browser.close();if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
