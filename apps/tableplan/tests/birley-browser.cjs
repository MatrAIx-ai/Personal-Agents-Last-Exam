'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const defaultSeed=require('../scripts/gui-seed.cjs');
const catalogue=require('../evidence/data/birley/catalogue.json');
async function checkPrices(page,stage,expected,measurements){
 const original=page.viewportSize();
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});
  const rows=await page.locator('.quote-card .line-item .price').evaluateAll(nodes=>nodes.map(el=>{
   const range=document.createRange();
   range.selectNodeContents(el);
   const box=range.getBoundingClientRect();
   return {text:el.textContent.trim(),lines:range.getClientRects().length,
    fits:box.width>0&&box.left>=0&&box.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth};
  }));
  assert.deepEqual(rows,[{text:expected,lines:1,fits:true}],stage+' summary at '+width);
  measurements.push({stage,width,...rows[0]});
 }
 await page.setViewportSize(original);
}
async function run(large,measurements){
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tp-import-'));

 fs.mkdirSync(out,{recursive:true});
 let host,infra,browser,page;
 try{
  host=await start({app:'tableplan',registry:path.resolve(__dirname,'../tableplan.registry.json'),stateDir,run:'birley-test',profile:'scenario'});
  infra=new Client('tableplan','infra',host.run,stateDir,'birley-inspector',{registry:host.registry});
  await infra.initialize();
  const snapshot=async()=>(await infra.call('env.snapshot')).snapshot;
  const initial=await snapshot();
  assert.deepEqual(initial.data,defaultSeed().data);
  assert.equal(initial.virtual_now,defaultSeed().virtual_now);
  browser=await chromium.launch();
  page=await browser.newPage({locale:'en-GB',timezoneId:'Europe/London',viewport:{width:1280,height:900}});
  const errors=[];
  page.on('request',request=>{
   if(request.resourceType()==='image'&&/\/birley\/|imgix\.net/.test(request.url()))errors.push('Unexpected merchant image');
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
  page.setDefaultTimeout(5000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=name=>button(name).first().click();
  const field=name=>page.getByLabel(name,{exact:true});
  const see=text=>page.getByText(text,{exact:true}).first().waitFor();
  const shots=[],captures={};
  const shot=async (name,fullPage=true)=>{console.log(name);
   await page.evaluate(async()=>{
    window.scrollTo({top:0,behavior:'instant'});await document.fonts.ready;
    await Promise.all([...document.images].filter(i=>i.offsetWidth).map(i=>{i.loading='eager';return i.decode();}));
    // Allow the compositor to repaint after switching between desktop and phone widths.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
   });
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
   const viewport=page.viewportSize();
   if(large){shots.push(name);return;}
   const options={path:path.join(out,'app-'+name+'.jpg'),quality:88,animations:'disabled',caret:'hide'};
   if(/^(batch|sandwich)(-mobile)?$/.test(name)){
    const add=button('Add Individual Sandwiches');
    const box=await add.boundingBox();
    assert(box.y>=0&&box.y+box.height<=viewport.height,'Add to Order should stay visible on '+name);
   }
   if(/^(mixed|basket|multi-cart)(-mobile)?$/.test(name)){
    const checkout=await button('Checkout').boundingBox();
    assert(checkout.y+checkout.height<=viewport.height&&checkout.y>viewport.height*.75,'Checkout position on '+name);
   }
   const address=/^(address|billing)(-mobile)?$/.test(name);
   if(address){
    const body=page.locator('dialog[open] .address-content');
    const box=await body.boundingBox();
    assert.equal(box.width,viewport.width===390?328:538);
    assert(box.y>=0&&box.y+box.height<=viewport.height,name+' form must fit');
    await page.screenshot({...options,path:path.join(out,'dialog-'+name+'.jpg')});
    await body.screenshot(options);
   }else{
    if(name==='batch-mobile'){
     // A tall capture can contain unpainted tiles immediately after a viewport change.
     let previous,stable=false;
     for(let attempt=0;attempt<5;attempt++){
      const current=await page.screenshot({...options,fullPage});
      if(previous?.equals(current)){stable=true;break;}
      previous=current;
     }
     assert(stable,'Unstable mobile menu capture');
    }else await page.screenshot({...options,fullPage});
   }
   captures[name]={...viewport,scope:address?'form':fullPage?'page':'viewport'};
   shots.push(name);
  };
  const both=async(name,full=true)=>{
   await shot(name,full);
   await page.setViewportSize({width:320,height:640});
   assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.bundle-group,.profile-form')].every(x=>x.scrollWidth<=x.clientWidth)),name+' narrow overflow');
   await page.setViewportSize({width:390,height:844});
   if(['breakfast','categories'].includes(name)){
    const left=await page.locator('.category-grid button').evaluateAll(cards=>cards.map(x=>x.offsetLeft));
    assert.equal(new Set(left).size,1);
   }
   if(name==='dessert-lunch'||name==='bundle'){
    const order=await page.locator('.birley-card>summary strong').evaluateAll(nodes=>
     nodes.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(n=>n.textContent));
    assert.deepEqual(order,name==='dessert-lunch'
     ?['Dessert Platters & Boxes','Fresh Fruit, Fruit Pots & Fruit Basket','Individual Cakes & Desserts']
     :['Classic Platter & Salad Lunch Bundle','Salad Sharer Bundle','Sandwich Platter Bundle','Speciality Platter & Salad Lunch Bundle']);
   }
   await shot(name+'-mobile',full);
   await page.setViewportSize({width:1280,height:900});
   if(name==='profile')await page.locator('.account-menu[open]').waitFor();
  };
  const zip=async code=>{await field('Postcode').fill(code);await click('Search');};
  await page.goto(host.accessUrl);
  const open=name=>page.locator('.offer summary').filter({hasText:name}).first().click();
  const basket=()=>click('Basket');
  const changeDelivery=async()=>{await basket();await click('Change delivery');};
  const editor=page.locator('.line-editor[open]');
  const saveQuantity=async n=>{
   await editor.getByLabel('Quantity').fill(n);
   await editor.getByRole('button',{name:'Save changes'}).click();
  };
  const emptyBasket=async()=>{
   const remove=page.locator('.shop-drawer button[aria-label^="Remove "]');
   assert.equal(await page.locator('.shop-drawer .step').count(),0);
   assert.equal(await button('Clear basket').count(),0);
   while(await remove.count())await remove.first().click();
  };
  const account=async name=>{
   const m=page.locator('.account-menu');
   if(!await m.evaluate(e=>e.open))await m.locator('summary').click();
   await click(name);
  };
  await button('Search').waitFor();await both('start');
  assert(await page.evaluate(async()=> (await document.fonts.load('700 18px Inter')).length>0));
  assert.deepEqual(await page.locator('.business-contact span').allTextContents(),['0207 240 3340','info@birleys.co.uk']);
  assert.equal(await page.locator('.business-contact a').count(),0);
  assert(await page.locator('.postcode-search').evaluate(n=>n.querySelector('svg')&&
   Math.abs(n.querySelector('input').getBoundingClientRect().right-n.querySelector('button').getBoundingClientRect().left)<2));
  await account('Profile');await field('First name').waitFor();
  await field('First name').fill('Discarded');await click('Cancel');
  assert.equal(await field('First name').inputValue(),'Sam');
  await both('profile');
  await account('Orders');await page.locator('.order-row').first().waitFor();
  assert.equal(initial.data.orders.length,37);
  assert.equal(initial.data.addresses.length,3);
  await shot('orders',false);
  await click('Filter');await shot('filter',false);
  const historyRows=page.locator('.order-row');
  assert.equal(await historyRows.count(),10);
  await page.locator('.order-period summary').click();await click('All');
  assert.equal(await historyRows.count(),initial.data.orders.length);
  for(const {address} of initial.data.addresses){
   await field('Filter For').fill(address.street);await click('Apply');
   const expected=initial.data.orders.filter(o=>o.revisions.at(-1).configuration.address===address.street);
   assert.equal(await historyRows.count(),expected.length);
   for(const o of expected)assert.equal(await button('View Order '+o.id.slice(6)+' summary').count(),1);
  }
  await click('Clear');await click('Create new order');
  await zip('EC2M 0AA');await see('No delivery data for this postcode.');
  assert.equal(await field('Date').count(),0);
  await zip('sw1a1aa');await field('Date').waitFor();
  assert.equal(await field('Postcode').inputValue(),'SW1A 1AA');
  await zip('M1 1AE');await see('This location is outside of our normal delivery zone. Please email or call 020 7240 3340 to see if we can help.');await shot('outside');
  await zip('EC2M 1JJ');assert.equal(await field('Date').inputValue(),'2026-12-30');await shot('ready');
  await field('Date').fill('2027-01-09');assert(await button('Continue').count()===0);
  await shot('weekend');
  await field('Date').fill('2027-01-02');assert.equal(await button('Continue').count(),0);await shot('weekend-in-range');
  await field('Date').fill('2027-01-06');
  const tabs=page.locator('.shop-tabs');
  const category=name=>tabs.getByRole('button',{name,exact:true}).click();
  const expand=name=>page.locator('.birley-card>summary').filter({hasText:name}).first().click();
  const select=async label=>{await field('Delivery time').selectOption({label});await click('Continue');};
  // At the default clock it is already past the previous-day pastry deadline.
  await field('Date').fill('2026-12-30');
  await select('10:00');await category('Breakfasts');await expand('Pastries & Bagels');
  assert(await field('Quantity for Plain Croissant').isDisabled());
  assert.equal(await page.locator('.delivery-strip').count(),0);
  assert.equal(await button('All menus').count(),0);
  assert(await page.locator('.item-line strong').first().evaluate(n=>getComputedStyle(n).fontFamily.includes('Inter')&&Number(getComputedStyle(n).fontWeight)>=700));
  await expand('Hot Breakfast');
  assert(await field('Quantity for Ham & Cheese Toastie on White Bread').isEnabled());
  await page.setViewportSize({width:390,height:844});await changeDelivery();
  await page.setViewportSize({width:1280,height:900});await field('Date').fill('2027-01-06');
  await select('10:30');assert.equal(await page.locator('.category-grid button').count(),3);
  await changeDelivery();await zip('E14 5EQ');await select('08:00');
  await category('Breakfasts');await expand('Hot Breakfast');
  const toastie='Ham & Cheese Toastie on White Bread';
  await field('Quantity for '+toastie).fill('8');await click('Add Hot Breakfast');await basket();
  await see('$65.38');assert(await button('Checkout').isDisabled());
  await page.locator('.shop-drawer').getByText('Delivery limited to EC1–EC4 for this menu.').waitFor();
  await emptyBasket();await click('Close');
  await changeDelivery();await zip('EC2M 1JJ');
  for(const [time,name,n] of [['08:00','breakfast',5],['12:00','categories',7]]){
   await select(time);
   assert.equal(await page.locator('.category-grid button').count(),n);await both(name);
   const sample=catalogue.selections.find(r=>r.time===time&&r.date==='2027-01-06'&&r.postcode==='EC2M 1JJ');
   for(const g of sample.categories){
    const c=catalogue.categories.find(x=>x.id===g.category);
    const id='c'+c.category_id;
    if(shots.includes(id))continue;
    await category(c.name);
    const names=await page.locator('.birley-card>summary strong').allTextContents();
    assert.deepEqual([...names].sort(),g.menus.map(m=>catalogue.menus.find(x=>x.id===m).name).sort());
    await shot(id);
   }
   if(time==='08:00')await changeDelivery();
  }
  await page.setViewportSize({width:970,height:900});
  await category('Lunch Bundles');
  const next=button('Next categories');
  await next.waitFor();
  await next.click();await page.waitForFunction(()=>document.querySelector('.shop-tabs').scrollLeft>0);
  await click('Previous categories');await page.waitForFunction(()=>document.querySelector('.shop-tabs').scrollLeft===0);
  await page.setViewportSize({width:1280,height:900});
  await category('Dessert Items');await both('dessert-lunch');
  await category('Lunch Bundles');await expand('Classic Platter & Salad Lunch Bundle');
  const classic='Add Classic Platter & Salad Lunch Bundle';
  await page.locator('.birley-card[open] legend').waitFor();
  const bundleQty=page.locator('.birley-card[open] .bundle-quantity input');
  assert.equal(await bundleQty.inputValue(),'');
  assert(await page.locator('.birley-card[open] .diet-icon[aria-label] svg').count()>0);
  assert(await page.locator('.birley-card:not([open])>summary p:nth-of-type(2)').first().evaluate(n=>
   getComputedStyle(n,'::after').content.includes('...')&&getComputedStyle(n.nextElementSibling).display==='none'));
  assert(await page.locator('.birley-card[open]>summary p:nth-of-type(3)').isVisible());
  await both('bundle');await click(classic);await see('Check the quantity for Classic Platter & Salad Lunch Bundle');
  await click('More Classic Platter & Salad Lunch Bundle');await click(classic);await see('Choose one option for 1. Sharing Salad');await shot('bundle-error');
  const radios=page.locator('.birley-card[open] input[type=radio]');
  const detail=page.locator('.birley-card[open] .bundle-option details').first();
  await detail.locator('summary').click();await detail.getByText(/Allergens/).waitFor();
  assert(!await radios.first().isChecked());
  await radios.first().check();await radios.nth(1).check();assert(!await radios.first().isChecked());
  await click(classic);await basket();await see('$180.07 each');
  await see('Classic Platter & Salad Lunch Bundle · Mediterranean Vegetarian Sharing Salad');
  await click('Edit Classic Platter & Salad Lunch Bundle');
  await editor.locator('select').selectOption({index:0});
  await editor.getByRole('button',{name:'Save changes'}).click();
  await see('Classic Platter & Salad Lunch Bundle · Chicken Caesar Sharing Salad');
  await emptyBasket();await click('Close');
  assert.equal(await radios.count(),3);assert(!await radios.nth(1).isChecked());
  await expand('Classic Platter & Salad Lunch Bundle');await expand('Sandwich Platter Bundle');
  const groups=page.locator('.birley-card[open] .bundle-group');
  await bundleQty.fill('1');
  await groups.first().getByRole('radio').first().check();
  await click('Add Sandwich Platter Bundle');await see('Choose one option for 2. Choice of Platter');
  await groups.nth(1).getByRole('radio').nth(1).check();
  await click('Add Sandwich Platter Bundle');await basket();await see('$179.02 each');
  await emptyBasket();await click('Close');
  const egg='Egg Mayonnaise and Crisped Bacon',chicken='Coronation Chicken with Salad';
  const sandwiches=()=>click('Add Individual Sandwiches');
  const qty=name=>field('Quantity for '+name);
  await category('Sandwich Platters & Individual Sandwiches');await expand('Individual Sandwiches');
  assert.equal(await qty(egg).inputValue(),'');assert.equal(await qty(egg).getAttribute('placeholder'),null);
  await qty(egg).fill('4');await qty(chicken).fill('2');await both('batch');
  await page.setViewportSize({width:390,height:844});
  await sandwiches();await basket();await see('$49.36');
  await click('Edit '+egg);
  assert(await editor.evaluate(n=>n.scrollWidth<=n.clientWidth));
  await editor.getByLabel('Quantity').fill('9');await page.keyboard.press('Escape');
  await see('$49.36');
  await page.setViewportSize({width:1280,height:900});
  assert.equal(await page.locator('.shop-drawer .shop-row').count(),2);
  await both('multi-cart',false);await click('Close');
  assert.equal(await qty(egg).inputValue(),'');
  await qty(egg).fill('1');await qty(chicken).fill('99');await sandwiches();
  await see('Choose 1–100 units per product.');await shot('quantity-error');assert.equal(await qty(egg).inputValue(),'1');
  await basket();await see('$49.36');assert.equal(await page.locator('.shop-drawer .shop-row').count(),2);
  await emptyBasket();await click('Close');await qty(chicken).fill('');await qty(egg).fill('');
  await shot('sandwich');
  assert.equal(await page.locator('.birley-card[open] .offer[open]').count(),0);
  await open(egg);
  await page.setViewportSize({width:320,height:760});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'narrow item overflow');await page.setViewportSize({width:1280,height:900});
  await open(egg);await field('Quantity for '+egg).fill('5');await sandwiches();
  await category('Drinks');await expand('Water & Soft Drinks');await qty('Can of Coke').fill('1');await click('Add Water & Soft Drinks');
  await basket();await see('$42.80');await see('$43.32');assert(await button('Checkout').isDisabled());await both('mixed',false);
  await click('Close');await category('Sandwich Platters & Individual Sandwiches');await expand('Individual Sandwiches');await qty(egg).fill('1');await sandwiches();
  await basket();await see('$50.84');await see('$51.36');await see('$0.52');assert(await button('Checkout').isEnabled());await both('basket',false);
  const displayed=page.locator('.shop-drawer .shop-row');
  assert.deepEqual(await displayed.locator('strong').allTextContents(),['$40.20','$8.04','$2.60']);
  const pencil=displayed.nth(1).getByRole('button',{name:'Edit '+egg});
  await pencil.click();await saveQuantity('96');
  await editor.getByText('Choose 1–100 units per product.').waitFor();
  await editor.getByRole('button',{name:'Cancel'}).click();
  assert.deepEqual(await displayed.locator('strong').allTextContents(),['$40.20','$8.04','$2.60']);
  await pencil.click();await saveQuantity('2');
  assert.deepEqual(await displayed.locator('strong').allTextContents(),['$40.20','$16.08','$2.60']);
  await click('Remove Can of Coke');
  assert.deepEqual(await displayed.locator('strong').allTextContents(),['$40.20','$16.08']);
  await click('Checkout');
  await field('Street address').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog.address-dialog[open]').waitFor({state:'hidden'});
  assert.equal(await page.locator('.checking>aside .shop-row').count(),2);
  const bottom=await button('Get quote').evaluate(b=>b.getBoundingClientRect().bottom);
  assert(bottom>0&&bottom<=900,'Two-line Get quote bottom '+bottom);
  assert(await page.locator('.checking>aside').evaluate(n=>n.scrollHeight<=n.clientHeight+1));
  assert(!(await page.locator('body').innerText()).includes('ORCHARD5'));
  await click('Add More Items');await basket();
  await emptyBasket();await click('Close');
  if(large){
   await category('Lunch Bundles');await expand('Classic Platter & Salad Lunch Bundle');
   await bundleQty.fill('1');await radios.first().check();await click(classic);
  }else{
   await category('Sandwich Platters & Individual Sandwiches');await expand('Individual Sandwiches');
   await field('Quantity for '+egg).fill('6');await sandwiches();
  }
  const [price,updated]=large?['$180.07','$360.14']:['$48.24','$56.28'];
  await basket();await click('Checkout');
  await field('Street address').waitFor();assert(!await field('Address postcode').isEditable());
  await both('address',false);
  await page.keyboard.press('Escape');await both('empty-checkout');
  const same=field('Use delivery address for billing');
  await same.uncheck();await click('Add billing address');await field('Street address').waitFor();
  assert(await field('Address postcode').isEditable());
  await both('billing',false);await click('Close address dialog');
  assert.equal((await snapshot()).data.addresses.length,3);await same.check();
  await click('Add delivery address');
  await field('Street address').fill('10 Example Lane');await click('Save address');
  await page.locator('dialog.address-dialog[open]').waitFor({state:'hidden'});
  await field('Event name').fill('Planning lunch');await shot('checkout');
  await page.locator('aside').getByLabel('Voucher code').fill('ORCHARD5');
  await click('Apply voucher');await see(large?'$175.07':'$43.24');
  await click('Remove voucher');await see(price);
  await click('Get quote');await see('Total '+price);await checkPrices(page,'quote',price,measurements);await shot('quote');
  const confirm=async label=>{
   await field('I accept the Terms & Conditions').check();await click(label);await click('Confirm');await button('Change order').waitFor();
  };
  await confirm('Review confirmation');await shot('order');
  await click('Change order');await basket();await click('Edit '+(large?'Classic Platter & Salad Lunch Bundle':egg));await saveQuantity(large?'2':'7');await click('Checkout');
  await click('Get quote');await see('Total '+updated);await checkPrices(page,'change',updated,measurements);await shot('change');await confirm('Review change');await shot('changed');
  await click('Cancel order');await shot('cancel',false);await click('Yes');await see('Amount due $0.00');await shot('cancelled');
  const order=(await snapshot()).data.orders.at(-1);
  assert.deepEqual(order.revisions.map(x=>x.amounts.total_cents),large?[18007,36014]:[4824,5628]);assert.equal(order.status,'cancelled');
  await account('Profile');await field('First name').fill('Iris');await click('Save changes');await see('Profile saved.');
  await page.reload();await field('First name').waitFor();
  assert.equal(await field('First name').inputValue(),'Iris');
  assert.deepEqual(errors,[]);
  return {passed:true,merchant:initial.data.merchant_id,run:host.run,account:initial.data.account_id,
   browser:browser.version(),shots,captures,errors,receipt:{status:order.status,totals:order.revisions.map(r=>r.amounts.total_cents)}};
 }catch(err){console.error((await page?.locator('body').innerText())?.slice(-600));throw err;}
 finally{await browser?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
const out=path.resolve(__dirname,'../evidence/layout/birley');
(async()=>{
 const measurements=[];
 const flow=await run(false,measurements);
 const bundle=await run(true,measurements);
 assert.equal(measurements.length,16);
 fs.writeFileSync(path.join(out,'flow.json'),JSON.stringify({...flow,bundleReceipt:bundle.receipt,measurements},null,2)+'\n');
 console.log(flow.shots.length,'Birley states passed and',measurements.length,'price checks');
})().catch(err=>{console.error(err);process.exitCode=1;});
