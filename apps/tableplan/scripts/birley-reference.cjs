'use strict';
// Anonymous only. Optional --basket stops at a temporary cart. No order, payment or identity submission.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {base}=require('./birley-capture.cjs');
const dir=path.resolve(__dirname,'../evidence/layout/birley');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const b=await chromium.launch();
 try{
  for(const hour of ['08:00','12:00']){
   const p=await b.newPage({viewport:{width:1280,height:900},timezoneId:'Europe/London',locale:'en-GB'});
   const shot=async (name,fullPage=true)=>{
    await p.evaluate(async()=>{scrollTo(0,0);await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.offsetWidth).map(i=>i.decode().catch(()=>{})));});
    await p.waitForTimeout(800);
    await p.screenshot({path:path.join(dir,'source-'+name+'.jpg'),quality:88,fullPage});
    console.log(name,new Date().toISOString());
   };
   const pair=async(name,full=true)=>{
    await shot(name,full);
    await p.setViewportSize({width:390,height:844});
    await shot(name+'-mobile',full);
    await p.setViewportSize({width:1280,height:900});
   };
   await p.goto(base,{timeout:60000});await p.waitForTimeout(1500);
   if(hour==='08:00')await pair('start');
   await p.locator('[id$=tbPostCode]').fill('EC2M 1JJ');await p.locator('.btnSelPostcode').click();
   const date=p.locator('input[id$=tbSelectionDate]:visible'),time=p.locator('select[id$=ddlSelectionTime]');
   await date.waitFor();await time.locator('option[value="08:00"]').waitFor({state:'attached'});
   await p.waitForTimeout(2000);
   if(hour==='08:00'){assert.equal(await date.inputValue(),'30/12/2026');await shot('ready');
    await date.fill('02/01/2027');await date.press('Tab');await p.mouse.click(6,310);await p.waitForTimeout(3000);
    assert.equal(await time.locator('option').count(),0);await shot('weekend-in-range');
   }
   await date.fill('06/01/2027');await date.press('Tab');await p.mouse.click(10,320);await p.waitForTimeout(2300);
   await time.selectOption({label:hour});await p.locator('[id$=btnContinue]').click({timeout:60000});
   await p.locator('.menu-category-item').first().waitFor();
   assert((await p.locator('body').innerText()).includes('06 Jan '+hour));
   await pair(hour==='08:00'?'breakfast':'categories');
   for(const url of await p.locator('.menu-category-item').evaluateAll(a=>a.map(x=>x.href))){
    const id=new URL(url).searchParams.get('c');
    const existing=fs.existsSync(path.join(dir,'source-c'+id+'.jpg'));
    const lunch=hour==='12:00';
    if(existing&&!(lunch&&['1065','23452','19825'].includes(id)))continue;
    await p.waitForTimeout(1300);await p.goto(url,{timeout:60000});
    assert((await p.locator('body').innerText()).includes('06 Jan '+hour));
    if(!existing)await shot('c'+id);
    if(!lunch)continue;
    if(id==='1065')await pair('dessert-lunch');
    if(id==='23452'){
     await p.getByText('Classic Platter & Salad Lunch Bundle',{exact:true}).first().click();
     await pair('bundle');
    }
    if(id==='19825'){
     await p.getByText('Individual Sandwiches',{exact:true}).first().click();
     for(const [item,n] of [[33850,4],[33852,2]]){
      const field=p.locator('.menuitem-m2986-i'+item);
      await field.fill(String(n));await field.press('Tab');
     }
     await pair('batch');
     if(process.argv.includes('--basket')){
      await p.locator('.btnAddToOrder[data-id="2986"]').click();await p.waitForTimeout(3000);
      await p.locator('#hlBasket').click();await p.getByText('£39.90',{exact:true}).first().waitFor();
      await pair('multi-cart',false);
     }
    }
   }
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
