'use strict';
// Capture public menu states in a fresh anonymous session. Stop at the drawer.
// Review staged images and timestamps before promoting them into the gallery.
const {chromium}=require('playwright');
const {base}=require('./birley-capture.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.argv[2];
assert(dir,'Supply an output directory outside the gallery');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try{
  const desktop={width:1280,height:900},mobile={width:390,height:844};
  const p=await browser.newPage({viewport:desktop,timezoneId:'Europe/London',locale:'en-GB'});
  p.setDefaultTimeout(60000);
  const wait=ms=>p.waitForTimeout(ms);
  const failures=new Set();
  p.on('requestfailed',r=>{
   const file=new URL(r.url()).pathname.split('/').pop();
   if(r.failure()?.errorText==='net::ERR_CONNECTION_CLOSED'&&/\.css$|corev3.*js$/.test(file))failures.add(file);
  });
  async function visit(route){
   for(let n=0;n<3;n++){
    console.log(route,n+1);failures.clear();
    const r=await p.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});
    assert(r.ok()&&p.url().startsWith(base));
    await wait(4000);
    if(!failures.size)return;
    console.log('Missing assets',...failures);await wait(6000);
   }
   throw Error('Incomplete page');
  }
  async function shot(id,fullPage=false){
   await p.evaluate(async()=>{scrollTo(0,0);await document.fonts.ready;});
   await wait(1300);
   await p.screenshot({path:path.join(dir,'source-'+id+'.jpg'),quality:88,fullPage});
   fs.appendFileSync(path.join(dir,'times'),id+' '+new Date().toISOString()+'\n');
   console.log(id);
  }
  async function add(category,menu,item,count,name){
   await visit('menus/?c='+category);
   assert((await p.locator('body').innerText()).includes('06 Jan 12:00'));
   await p.getByText(name,{exact:true}).first().click();
   const qty=p.locator('.menuitem-m'+menu+'-i'+item);
   await qty.waitFor();await wait(2000);
   if(count===5)await shot('sandwich',true);
   await qty.fill(String(count));await qty.press('Tab');
   await p.locator('.btnAddToOrder[data-id="'+menu+'"]').click();await wait(6500);
  }
  async function drawer(id,total){
   const drawer=p.locator('#order-basket.show');
   if(!await drawer.count())await p.locator('#hlBasket').click();
   await drawer.waitFor({state:'attached'});await wait(2000);
   for(const size of [desktop,mobile]){
    await p.setViewportSize(size);await wait(1200);
    const amount=drawer.locator('.calculations-wrapper.total');
    await amount.waitFor();
    const actual=await amount.innerText();
    console.log(id,actual);
    assert(actual.includes(total));
    const disabled=await drawer.locator('[id$=btnCheckout]').getAttribute('disabled');
    assert.equal(disabled!==null,id==='mixed');
    await shot(id+(size===desktop?'':'-mobile'));
   }
   await p.setViewportSize(desktop);
  }
  await visit('');
  await p.locator('[id$=tbPostCode]').fill('EC2M 1JJ');await p.locator('.btnSelPostcode').click();
  const date=p.locator('[id$=tbSelectionDate]:visible');
  await date.waitFor();await wait(2700);await date.fill('06/01/2027');await date.press('Tab');
  await p.mouse.click(6,310);await wait(3300);
  await p.locator('select[id$=ddlSelectionTime]').selectOption({label:'12:00'});
  await p.locator('[id$=btnContinue]').click();await p.locator('.menu-category-item').first().waitFor();
  if(process.argv.includes('--validation')){
   if(!process.argv.includes('--quantity-only')){
    await visit('menus/?c=23452');
    await p.getByText('Classic Platter & Salad Lunch Bundle',{exact:true}).first().click();
    const count=p.locator('.txtNumPerson.menu-m151869');
    await count.fill('1');await count.press('Tab');await wait(1800);
    await p.locator('.btnAddToOrder[data-id="151869"]').click();await wait(1200);
    await p.getByText(/0 Selected.*Up to 1 item choices/).first().waitFor();
    await shot('bundle-error',true);
   }
   // Mirror the App's aggregate limit test. Do not assume the source rejects it.
   async function sandwichBatch(egg,chicken){
    await visit('menus/?c=19825');
    assert((await p.locator('body').innerText()).includes('06 Jan 12:00'));
    await p.getByText('Individual Sandwiches',{exact:true}).first().click();
    for(const [id,n] of [[33850,egg],[33852,chicken]]){
     const input=p.locator('.menuitem-m2986-i'+id);
     await input.fill(String(n));await input.press('Tab');await wait(800);
     assert.equal(await input.inputValue(),String(n));
    }
    if(chicken===99)await shot('quantity-input',true);
    await p.locator('.btnAddToOrder[data-id="2986"]').click();
    // The first toast heading belongs to a permanently hidden popover template.
    await wait(1800);
    if(chicken===99)await shot('quantity-error',true);
    await wait(4800);
   }
   await sandwichBatch(4,2);
   await sandwichBatch(1,99);
   const panel=p.locator('#order-basket.show');
   if(!await panel.count())await p.locator('#hlBasket').click();
   await panel.locator('.calculations-wrapper.total').waitFor();
   await wait(1500);
   await shot('quantity-basket');
   const total=await panel.locator('.calculations-wrapper.total').innerText();
   console.log(total);
   assert(total.includes('734.45'));
   return;
  }
  const egg=n=>add(19825,2986,33850,n,'Individual Sandwiches');
  await egg(5);
  await add(1046,3572,48903,1,'Water & Soft Drinks');
  await drawer('mixed','£35.02');
  await egg(1);
  await drawer('basket','£41.52');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
