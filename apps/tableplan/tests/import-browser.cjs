'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const {build}=require('../scripts/menu-import.cjs');
const {sample}=require('../scripts/menu-sample.cjs');
(async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tp-import-'));
 const out=path.resolve(process.env.TABLEPLAN_EVIDENCE||'.artifacts/tableplan','import');
 fs.mkdirSync(out,{recursive:true});
 let host,infra,browser,page;
 try{
  host=await start({app:'tableplan',registry:path.resolve(__dirname,'../tableplan.registry.json'),stateDir,run:'import-test',profile:'scenario'});
  infra=new Client('tableplan','infra',host.run,stateDir,'import-inspector',{registry:host.registry});
  await infra.initialize();
  const snapshot=async()=>(await infra.call('env.snapshot')).snapshot;
  const loaded=await infra.call('env.load_seed',{...build(sample()).seed,
   expected_version:(await infra.call('env.snapshot')).version,request_id:'load-import'});
  assert.equal(loaded.status,'ready',loaded.message);
  browser=await chromium.launch();
  page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
  page.setDefaultTimeout(5000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=name=>button(name).first().click();
  const field=name=>page.getByLabel(name,{exact:true});
  const see=text=>page.getByText(text,{exact:true}).first().waitFor();
  const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
  const zip=async code=>{await field('Postcode').fill(code);await click('Search');};
  await page.goto(host.accessUrl);
  const open=name=>page.locator('.offer summary').filter({hasText:name}).first().click();
  const basket=()=>click('Basket');
  await page.setViewportSize({width:320,height:740});
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Narrow screen overflow');
  await zip('M1 0AA');await see('This postcode is outside our delivery area.');
  await zip('EC2M 0AZ');await see('No delivery data for this postcode.');
  await zip('ec2m0aa');await field('Date').fill('2026-06-09');
  assert.equal(await field('Delivery time').locator('option').count(),2);
  await field('Delivery time').selectOption({label:'12:00'});await click('View menus');
  await fit();await field('Menu category').selectOption({label:'Sandwiches'});await open('Lemon garden wrap');
  await fit();
  await field('Quantity for Lemon garden wrap').fill('101');await click('Add Lemon garden wrap');
  assert.equal(await page.locator('.cart-count').innerText(),'0');
  await field('Quantity for Lemon garden wrap').fill('5');await click('Add Lemon garden wrap');
  const move=async(code,day)=>{
   await click('Change delivery');await zip(code);await field('Date').fill('2026-06-'+day);
   await field('Delivery time').selectOption({label:'12:00'});await click('View menus');await basket();
  };
  await move('EC2M 0AB','09');await see('$9.10 each');await see('$45.50');await click('Close');
  await move('EC2M 0AC','11');await see('Unavailable for this delivery');
  assert(await button('Checkout').isDisabled());await click('Close');
  await move('EC2M 0AA','09');await see('$8.97 each');await fit();
  await page.setViewportSize({width:1280,height:900});await shot('basket');await click('Checkout');
  await field('Street address').fill('10 Example Lane');await click('Save address');
  await page.locator('dialog.address-dialog[open]').waitFor({state:'hidden'});
  await field('Event name').fill('Garden club');await click('Get quote');
  await see('Total $44.85');await shot('quote');
  await field('I accept the Terms & Conditions').check();
  await click('Review confirmation');await click('Confirm');await button('Change order').waitFor();
  const {orders}= (await snapshot()).data;
  assert.equal(orders.length,1);
  const {currency,total_cents}=orders[0].revisions[0].amounts;
  assert.equal(currency,'USD');assert.equal(total_cents,4485);
  assert.deepEqual(errors,[]);
  await shot('confirmed');
  fs.writeFileSync(path.join(out,'flow.json'),JSON.stringify({source:'synthetic',postcode:'EC2M 0AA',
   quantity:5,item:'wrap',currency,total_cents:total_cents,errors},null,2)+'\n');
  console.log('Imported menu browser flow passed');
 }catch(err){console.error((await page?.locator('body').innerText())?.slice(-900));throw err;}
 finally{await browser?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
