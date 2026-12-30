'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const {lineName}=require('../gui/public/basket.js');
async function checkCustomers(first,last){
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tp-acceptance-'));
 fs.mkdirSync(out,{recursive:true});
 let host,infra,browser,page;
 try{
  host=await start({app:'tableplan',registry:path.resolve(__dirname,'../tableplan.registry.json'),stateDir,run:'acceptance-test',profile:'scenario'});
  infra=new Client('tableplan','infra',host.run,stateDir,'acceptance-inspector',{registry:host.registry});
  await infra.initialize();
  const snapshot=async()=>(await infra.call('env.snapshot')).snapshot;
  browser=await chromium.launch();
  page=await browser.newPage({viewport:{width:1280,height:900}});
  const accounts=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
  page.setDefaultTimeout(7000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=name=>button(name).first().click();
  const field=name=>page.getByLabel(name,{exact:true});
  const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
  const rows=page.locator('.order-row');
  const fit=async label=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow');
  const account=async name=>{
   const menu=page.locator('.account-menu');
   if(!await menu.evaluate(n=>n.open))await menu.locator('summary').click();
   await click(name);
  };
  const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
  for(let i=first;i<=last;i++){
   const seed=require('../fixtures/history/customer-'+i+'.json'),{orders,invoices,profile}=seed.data;
   assert.equal(seed.data.merchant_id,'merchant-birleys');
   const loaded=await infra.call('env.load_seed',{...seed,policies:require('../fixtures/policies.json'),
    expected_version:(await infra.call('env.snapshot')).version,request_id:'accept-'+i});
   assert.equal(loaded.status,'ready',loaded.message);
   const width=[390,1280,320,768][(i-1)%4];
   await page.setViewportSize({width,height:844});
   if(i===first)await page.goto(host.accessUrl);
   else{
    await page.evaluate(()=>history.replaceState(null,'','#/menu'));
    await page.reload();
   }
   await button('Search').waitFor();await fit('start');
   await account('Orders');await rows.first().waitFor();
   await page.locator('.order-period summary').click();await click('All');
   assert.equal(await rows.count(),orders.length);
   await fit('orders');if(i<=2)await shot('orders-'+width);
   let items=0;
   for(const order of orders){
    const r=order.revisions.at(-1),id=order.id.split('-')[1];
    const name='View Order '+id+' summary';
    const row=rows.filter({has:button(name)});
    assert.equal(await row.locator('.order-total').innerText(),order.status==='cancelled'?'Amount due $0.00':money(r.amounts.total_cents));
    await click(name);
    const main=page.locator('.order-detail-main');
    await main.waitFor();await fit(order.id);
    const text=await main.innerText();
    const checkout=r.configuration.checkout;
    const contacts=await main.locator('.contact-box').evaluateAll(boxes=>
     boxes.map(box=>Array.from(box.querySelectorAll('p'),p=>p.textContent)));
    assert.equal(contacts.length,1+order.disclosures.length);
    const details=[checkout,...order.disclosures.map(d=>d.fields.checkout)];
    for(const [index,c] of details.entries()){
     const location=[c.building,c.room].filter(Boolean).join(' · ');
     assert.deepEqual(contacts[index],[c.contact,[c.telephone,c.mobile].filter(Boolean).join(' · '),
      location,...(c.delivery_instructions?[c.delivery_instructions]:[])]);
    }
    assert(text.includes(checkout.po_number||'Not supplied'));
    assert(text.includes(r.configuration.instructions));
    assert(text.includes(profile.first_name+' '+profile.last_name));
    const lines=main.locator('.line-item');
    assert.equal(await lines.count(),r.amounts.lines.length);
    for(const [j,line] of r.amounts.lines.entries()){
     const detail=await lines.nth(j).innerText();
     assert(detail.includes(line.quantity+' × '+lineName(r.package_snapshot.shop,r.configuration.basket[j])));
     assert(detail.includes(money(line.unit_cents)+' each · VAT '+money(line.vat_cents)));
     assert(detail.includes(money(line.subtotal_cents)));items++;
    }
    const invoice=invoices.find(x=>x.order_id===order.id);
    const panel=main.locator('.invoice-panel');
    if(invoice){
     assert((await panel.innerText()).includes('Total '+money(invoice.contents.total_cents)));
    }else{
     await panel.locator('summary').click();
     assert((await panel.innerText()).includes(order.status==='cancelled'?'No invoice required':'Pending'));
    }
    assert.equal(await button('Cancel order').count()+await button('Change order').count(),0);
    if(order===orders[0]){
     if(i<=2)await shot('detail-'+width);
     await page.goBack();await rows.first().waitFor();
     await page.goForward();await main.waitFor();
     assert((await main.innerText()).includes(r.configuration.checkout.po_number));
    }
    await page.goBack();await rows.first().waitFor();
   }
   const branch=seed.data.addresses.at(-1).address;
   const prior=orders.find(o=>o.status==='delivered'&&o.revisions.at(-1).configuration.address===branch.street);
   const source=prior.revisions.at(-1);
   await rows.filter({has:button('View Order '+prior.id.slice(6)+' summary')}).getByRole('button',{name:'Reorder'}).click();
   await page.locator('.shop-menu').waitFor();
   assert.equal(new URL(page.url()).hash,'#/menu');
   await account('Profile');await field('First name').waitFor();
   await account('Back to order');
   await click('Basket');await button('Checkout').waitFor();
   await fit('basket');
   assert.equal(await page.locator('.shop-drawer .shop-row').count(),source.configuration.basket.length);
   await click('Checkout');await fit('checkout');
   assert.equal(await field('PO Number').inputValue(),'');
   const original=source.configuration.checkout;
   assert.equal(await field('Building').inputValue(),original.building);
   assert.equal(await field('Room').inputValue(),original.room);
   assert.equal(await field('Delivery Instructions').inputValue(),original.delivery_instructions);
   assert.equal(await field('Delivery Contact').inputValue(),profile.first_name+' '+profile.last_name);
   await field('Event name').fill('Synthetic reorder '+i);
   await click('Get quote');
   await button('Review confirmation').waitFor();await fit('quote');
   const quote=(await snapshot()).data.quotes.at(-1);
   assert.deepEqual(quote.configuration.basket,source.configuration.basket);
   assert.deepEqual(quote.configuration.checkout.delivery,branch);
   assert.deepEqual(quote.configuration.checkout.billing,source.configuration.checkout.billing);
   assert(quote.configuration.window_id.startsWith('service-'));
   assert.equal(quote.amounts.currency,'USD');
   await field('I accept the Terms & Conditions').check();
   await click('Review confirmation');await click('Confirm');await button('Change order').waitFor();
   await page.reload();await button('Change order').waitFor();await fit('reloaded order');
   const state=(await snapshot()).data;
   assert.deepEqual(state.orders.slice(0,-1),orders);
   assert.deepEqual(state.invoices,invoices);
   assert.equal(state.orders.length,orders.length+1);
   assert.deepEqual(state.orders.at(-1).revisions[0].amounts,quote.amounts);
   assert.deepEqual(errors,[]);
   accounts.push({account:seed.data.account_id,width,orders:orders.length,items,addresses:seed.data.addresses.length,reordered_from:prior.id,delivery_details_checked:orders.length,invoices:invoices.length,
    cancelled:orders.filter(o=>o.status==='cancelled').length,reorder_cents:quote.amounts.total_cents});
   console.log('Verified customer '+i);
  }
  return accounts;
 }catch(err){console.error((await page?.locator('body').innerText())?.slice(-850));throw err;}
 finally{await browser?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
const out=path.resolve(process.env.TABLEPLAN_EVIDENCE||'.artifacts/tableplan','acceptance');
Promise.all([checkCustomers(1,6),checkCustomers(7,12)]).then(groups=>{
 const accounts=groups.flat();
 assert.equal(new Set(accounts.map(a=>a.account)).size,12);
 fs.writeFileSync(path.join(out,'flow.json'),JSON.stringify({passed:true,source:'synthetic',catalogue_source:'birley-store-215',currency:'USD',accounts,errors:[]},null,2)+'\n');
}).catch(err=>{console.error(err);process.exitCode=1;});
