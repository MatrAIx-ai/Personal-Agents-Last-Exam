'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{launch}=require('../examples/web-demo.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-receipts-'));let host,browser;const checks=[],errors=[];
 try{
  host=await launch({stateDir:dir,run:'receipt-presentation',persona:'ruth'});
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const context=await browser.newContext({viewport:{width:1440,height:1100}}),page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.accessUrl);await page.locator('.repair-card').first().waitFor();
  const jobs=(await host.client.call('mendline.jobs.list')).jobs,before=JSON.stringify(jobs);
  const checkDates=async(card,r)=>{
   const fields=await card.locator('.scope-facts').evaluate(el=>Object.fromEntries([...el.children].map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent])));
   const formatted=value=>value?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'}).format(new Date(value))+' ET':'Not recorded';
   assert.equal(fields['Booking recorded'],formatted(r.created_at));assert.equal(fields['Actual collection'],formatted(r.collected_at));assert.equal(fields['Actual household delivery'],formatted(r.delivered_at));
  };

  const unresolved=jobs.find(j=>j.cases?.some(c=>c.status==='open')&&j.returns?.some(r=>r.missing_part_ids?.length));assert.ok(unresolved);
  await page.goto(host.url+'/?view=returns&job='+unresolved.id);await page.locator('.receipt-card').waitFor();
  assert.match(await page.locator('.receipt-card').innerText(),/Actual collection[\s\S]*Actual household delivery/);
  assert.match(await page.locator('.receipt-exception').innerText(),/Missing at this delivery/);
  await checkDates(page.locator('.receipt-card'),unresolved.returns[0]);
  await page.getByRole('button',{name:'Review material claims',exact:true}).click();await page.locator('.claim-card').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('view'),'invoices');
  assert.equal(await page.locator('.invoice-card .badge').first().textContent(),'settled');
  assert.equal(await page.locator('.claim-card .badge').first().textContent(),'open');
  assert.match(await page.locator('.resolution-evidence').innerText(),/missing/);
  assert.equal(await page.getByRole('button',{name:'Close resolved claim',exact:true}).count(),0);
  checks.push('A settled charge and delivered item remain visibly separate from missing originals and a pending open claim; navigation opens the same repair');
  const recovered=jobs.find(j=>j.cases?.some(c=>c.cycle===2&&c.recoveries?.length===2));assert.ok(recovered);
  await page.goto(host.url+'/?view=invoices&job='+recovered.id);await page.locator('.claim-card').waitFor();
  const claim=recovered.cases.find(c=>c.cycle===2),receipts=page.locator('.claim-card .receipt-card');assert.equal(await receipts.count(),2);
  for(const r of claim.recoveries){const card=page.locator('[data-receipt-id="'+r.id+'"]');assert.match(await card.locator('h3').innerText(),new RegExp('claim cycle '+r.cycle,'i'));assert.equal(await card.locator('.badge').textContent(),r.status);const entries=await card.locator('dd').allTextContents();assert.ok(!entries.includes('Not recorded'));assert.ok(entries.includes(r.address));await checkDates(card,r);}
  await page.getByText('Claim history and reference',{exact:true}).click();assert.match(await page.locator('.claim-history').innerText(),/reopened/);
  assert.equal(await page.getByRole('button',{name:'Reopen claim',exact:true}).count(),1);
  checks.push('Both recovery receipts retain distinct IDs and claim cycles; reopened history and reopening control remain reachable');
  const refunded=jobs.find(j=>j.obligations?.some(o=>o.kind==='repair_refund'));assert.ok(refunded);
  await page.goto(host.url+'/?view=invoices&job='+refunded.id);await page.locator('.invoice-card').first().waitFor();
  for(const o of refunded.obligations){const card=page.locator('[data-obligation-id="'+o.id+'"]');const total=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(o.amount_cents/100);assert.equal(await card.locator('tfoot td').innerText(),total);if(o.kind==='repair_refund')assert.equal(await card.locator('.badge').textContent(),o.status==='settled'?'Refund settled':'Refund authorized — awaiting settlement');}
  checks.push('Charge/refund line totals match MCP obligations; refund settlement is labeled separately');
  const shots=process.env.PALE_MENDLINE_RECEIPT_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const [name,route,id] of [['missing-return','returns',unresolved.id],['reopened-claim','invoices',recovered.id]])for(const width of [320,390,768,1440]){
   const fresh=await browser.newContext({viewport:{width,height:1100},storageState:await context.storageState()}),view=await fresh.newPage();
   try{view.setDefaultTimeout(8000);view.on('pageerror',e=>errors.push(e.message));await view.goto(host.url+'/?view='+route+'&job='+id);await view.locator(route==='returns'?'.receipt-card':'.claim-card').first().waitFor();assert.ok(await view.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots&&[390,1440].includes(width))await view.screenshot({path:path.join(shots,name+'-'+width+'.png'),fullPage:true});await view.reload();await view.locator(route==='returns'?'.receipt-card':'.claim-card').first().waitFor();
    const keyboardReach=async target=>{
     for(let step=0;step<160;step++){
      if(await target.evaluate(el=>el===document.activeElement)){
       assert.ok(await target.evaluate(el=>{const s=getComputedStyle(el);return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0;}),'Focused control has a visible outline');
       return;
      }
      await view.keyboard.press('Tab');
     }
     throw new Error(`Keyboard cannot reach ${await target.textContent()} at ${width}`);
    };
    const expand=async target=>{
     await keyboardReach(target);await view.keyboard.press('Enter');
     assert.equal(await target.evaluate(el=>el.parentElement.open),true);
     assert.ok(await target.evaluate(el=>el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0),'Focused disclosure is in view');
    };
    if(route==='returns'){
     await expand(view.locator('.receipt-card summary'));
     assert.ok(await view.getByText(unresolved.returns[0].id,{exact:true}).isVisible());
     const link=view.getByRole('button',{name:'Review material claims',exact:true});
     await keyboardReach(link);await view.keyboard.press('Enter');await view.locator('.claim-card').waitFor();
     assert.equal(new URL(view.url()).searchParams.get('job'),id);
     assert.equal(new URL(view.url()).searchParams.get('view'),'invoices');
     await expand(view.locator('.invoice-card summary').first());
     await expand(view.getByText('Claim history and reference',{exact:true}));
    }else{
     await expand(view.getByText('Claim history and reference',{exact:true}));
     assert.ok(await view.locator('.claim-history').isVisible());
     assert.match(await view.locator('.claim-history').innerText(),/reopened/);
     for(const receipt of claim.recoveries){
      const card=view.locator('[data-receipt-id="'+receipt.id+'"]');
      await expand(card.locator('summary'));assert.ok(await card.getByText(receipt.id,{exact:true}).isVisible());
     }
     await keyboardReach(view.getByLabel('What is still missing?',{exact:true}));
     await keyboardReach(view.getByRole('button',{name:'Reopen claim',exact:true}));
    }
}finally{await fresh.close();}
  }
  assert.equal(JSON.stringify((await host.client.call('mendline.jobs.list')).jobs),before);assert.deepEqual(errors,[]);
  checks.push('Keyboard-only receipt/history disclosures and same-repair navigation work with visible focus at 320/390/768/1440 pixels; reopening form is reachable without submission');
  checks.push('Mobile/desktop receipt and claim pages fit and survive reload; browsing leaves business records unchanged');
  return {passed:true,browser:browser.version(),checks,browser_errors:errors};
 }finally{if(browser)await browser.close();if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
