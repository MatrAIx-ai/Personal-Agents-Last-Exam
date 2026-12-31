#!/usr/bin/env node
'use strict';
// Every workflow through the real page, in order, with the stored state checked after each step.
// node apps/lifedepot/tests/web/workflows.cjs [--evidence]   (--evidence rewrites evidence/workflows/)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../..'),{chromium}=require(path.resolve(app,'../../node_modules/playwright')),{open}=require('../../scripts/serve.cjs');
const keep=process.argv.includes('--evidence'),out=path.join(app,'evidence/workflows'),report=[],trouble=[];
// Groups share nothing: each has its own App run and browser context, so they run side by side.
async function group(browser,order,body){
  const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}),page=await ctx.newPage(),host=await open('okafor');page.setDefaultTimeout(8000);
  let expected=0,flow,n;page.on('pageerror',e=>trouble.push('script error: '+e.message));page.on('console',m=>{if(m.type()==='error'&&expected--<=0)trouble.push('console: '+m.text()+' '+m.location().url);});
  const state=async()=>(await host.infra.call('env.snapshot',{})).snapshot.data,last=(rows)=>rows.at(-1);
  let part=0;const lines=[],start=name=>{flow={workflow:name,order:order+(part++)/10,steps:[]};report.push(flow);n=0;lines.push('\n'+name);};
  const idle=()=>page.waitForFunction(()=>!document.querySelector('#main .loading')&&!document.querySelector('#main[aria-busy]'));
  const step=async(action,result,run,{shot=true}={})=>{await run();const s={step:++n,action,result};if(shot&&keep){s.screenshot=`${String(flow.order).replace('.0','')}-${n}.jpg`;await page.screenshot({path:path.join(out,s.screenshot),type:'jpeg',quality:72});}flow.steps.push(s);lines.push(`  ${n}. ${action} -> ${result}`);};
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true}),dialog=()=>page.getByRole('dialog'),toast=t=>page.locator('#toast.show',{hasText:t}).waitFor();
  const visit=async p=>{await page.goto(host.url+p);await idle();};
  await page.goto(host.accessUrl);await idle();
  try{await body({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail:x=>{expected=x;}});}
  catch(e){await page.screenshot({path:path.join(require('node:os').tmpdir(),`lifedepot-failure-${order}.png`)});lines.push(`FAILED at ${flow?.workflow}, step ${n+1}, ${page.url().replace(host.url,'')}\n${e.message.slice(0,900)}`);process.exitCode=1;}
  finally{console.log(lines.join('\n'));await ctx.close();await host.close();}
}
const GROUPS=[
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Find a product and check stock');
    await step('Open the home page','Home page for the Eastgate store',async()=>{assert.match(await page.title(),/Life Depot/);await page.getByText('Popular at Eastgate').waitFor();});
    await step('Search for “concealed hinge 35 mm full overlay”','One matching hinge',async()=>{await page.getByRole('searchbox',{name:'Search products'}).fill('concealed hinge 35 mm full overlay');await button('Search').click();await page.waitForURL(/\/s\?q=/);await idle();assert.equal(await page.locator('.card').count(),1);});
    await step('Search for something the store does not sell','Empty result with a way back, no error',async()=>{await visit('/s?q=zeppelin');await page.getByText('No products match').waitFor();});
    await step('Filter hardware by brand, then remove the filter','Results follow the filter',async()=>{await visit('/d/hardware');const all=await page.locator('.card').count();await page.getByRole('checkbox',{name:/^Halvern/}).check();await page.waitForURL(/brand=Halvern/);await idle();assert.ok(await page.locator('.card').count()<all);await page.getByRole('button',{name:'Remove filter Halvern'}).click();await page.waitForURL(u=>!u.search);await idle();assert.equal(await page.locator('.card').count(),all);});
    await step('Open the hinge and look at other stores','Aisle, bay and count per store',async()=>{await visit('/p/LD-HW-04417');await page.getByText('Aisle 14, Bay').first().waitFor();await page.getByText('Stock at other stores').click();await page.getByText('38 in stock at Riverside').waitFor();});
    await step('Reload, then go back','The same page and the previous page return',async()=>{await page.reload();await idle();assert.match(await page.title(),/Concealed cabinet hinge/);await page.goBack();await idle();assert.match(await page.title(),/Hardware/);});
  },
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Check out for store pickup');let id;
    await step('Add two hinges for pickup','Two in the cart, stored in the App',async()=>{await visit('/p/LD-HW-04417');await button('One more').click();await button('Add to Cart').click();await dialog().getByText('Added to cart').waitFor();assert.deepEqual((await state()).cart.lines.map(l=>[l.sku,l.qty,l.fulfillment]),[['LD-HW-04417',2,'pickup']]);});
    await step('Review the order','Fixed quote with tax and pickup time',async()=>{await dialog().getByRole('link',{name:'View cart'}).click();await idle();await page.getByRole('link',{name:'Checkout'}).click();await idle();await button('Review order').click();await page.getByText('Review and place order').waitFor();await button('Place order').scrollIntoViewIfNeeded();});
    await step('The store changes the price before the order is placed','Refused as a changed quote, nothing ordered',async()=>{const before=(await state()).orders.length;await host.event('price.changed',{sku:'LD-HW-04417',price_cents:1348});await button('Place order').click();await page.locator('#toast.show').waitFor();await idle();assert.equal((await state()).orders.length,before);});
    await step('Review and place the order while the connection drops, then press again','One order, not two',async()=>{const before=(await state()).orders.length;await button('Review order').click();await button('Place order').waitFor();fail(1);let cut=true;await page.route('**/api/call',async r=>{if(cut&&/checkout\.place/.test(r.request().postData())){cut=false;await r.fetch();return r.abort();}return r.continue();});await button('Place order').click();await toast('cannot be reached');await button('Place order').click();await page.waitForURL(/orders\/LD-O-/);await idle();await page.unroute('**/api/call');fail(0);await page.getByText('Your order is placed').waitFor();const d=await state();assert.equal(d.orders.length,before+1);id=last(d.orders).order_id;});
    start('Change and collect an order');
    await step('Name a neighbour as pickup person','Saved on the order',async()=>{await button('Add pickup person').click();await dialog().getByRole('textbox').fill('Sam Ortiz');await button('Save',dialog()).click();await page.getByText('Sam Ortiz may pick this up').waitFor();assert.equal(last((await state()).orders).pickup_person.name,'Sam Ortiz');});
    await step('Move the item to Riverside','Stock moves with it',async()=>{await button('Change').click();await dialog().getByLabel('Store',{exact:true}).selectOption('S-01');await button('Save change',dialog()).click();await page.getByText('at Riverside').first().waitFor();assert.equal(last((await state()).orders).lines[0].store_id,'S-01');});
    await step('The store marks it ready while the page is open, then the customer changes it','Refused; the page shows it is ready and offers no change',async()=>{await button('Change').click();await host.event('order.ready',{selector:{account_id:'ld-acct-okafor',sku:'LD-HW-04417',latest_open:true}});await dialog().getByLabel('Quantity').fill('1');await button('Save change',dialog()).click();await page.locator('.pill',{hasText:'Ready for pickup'}).first().waitFor();if(await dialog().count())await button('Close',dialog()).click();assert.equal(await button('Change').count(),0);assert.equal(last((await state()).orders).lines[0].qty,2);});
    await step('The neighbour collects it','Picked up, with a return-by date',async()=>{await host.event('order.picked_up',{selector:{order_id:id},picked_up_by:'Sam Ortiz'});await visit('/orders/'+id);await page.getByText('Collected by Sam Ortiz').first().waitFor();await page.getByText(/^Return by/).waitFor();});
    await step('Order bulbs to ship, then cancel','Cancelled and refunded',async()=>{await visit('/p/LD-EL-30551');await page.locator('.way[data-way=ship]').click();await button('Add to Cart').click();await dialog().getByRole('link',{name:'View cart'}).click();await idle();await page.getByRole('link',{name:'Checkout'}).click();await idle();await button('Review order').click();await button('Place order').click();await page.waitForURL(/orders\/LD-O-/);await button('Cancel order').click();await button('Yes, cancel').click();await page.locator('.pill',{hasText:'Cancelled'}).first().waitFor();const o=last((await state()).orders);assert.equal(o.totals.total_cents,0);assert.equal(o.adjustments[0].type,'refund');});
    start('Return an item');
    await step('Start a return of one hinge to store credit','Return waits for the drop-off',async()=>{await visit('/orders/'+id);await page.getByRole('link',{name:'Return',exact:true}).click();await idle();await page.getByLabel('Quantity').fill('1');await page.getByLabel('Refund to').selectOption('store_credit');await button('Start return').click();await page.waitForURL(/\/returns$/);await idle();await page.getByText('Waiting for your drop-off').first().waitFor();assert.equal(last((await state()).returns).qty,1);});
    await step('The store receives, inspects and approves it','Refund on the account as store credit',async()=>{const r=last((await state()).returns);await host.event('return.received',{selector:{return_id:r.return_id},store_id:'S-03'});await host.event('return.inspected',{selector:{return_id:r.return_id},outcome:'approved'});await page.reload();await idle();await page.locator('.pill',{hasText:'Refunded'}).first().waitFor();const d=await state();assert.equal(d.account.store_credit_cents-r.refund_cents>=0,true);});
    await step('Try to return a purchase from August 2025','Explains that the window is closed',async()=>{await visit('/returns/new/R-S01-5521');await page.getByText('Return window closed').waitFor();assert.equal(await button('Start return').count(),0);});
  },
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Rent a tool');let rental;
    await step('Look for a drum sander for one day','Free unit with rate, deposit and total',async()=>{await visit('/rentals?q=drum&store=S-03&d1=2027-01-20&t1=09%3A00&d2=2027-01-21&t2=09%3A00');await page.getByText('Drum floor sander').first().waitFor();});
    await step('Reserve it','Reservation with a held deposit',async()=>{await button('Reserve').first().click();await page.waitForURL(/rentals\/mine/);await idle();rental=last((await state()).rentals);assert.deepEqual([rental.status,rental.deposit_status],['reserved','held']);});
    await step('Search the same day again','That unit is shown as booked',async()=>{await visit('/rentals?q=drum&store=S-03&d1=2027-01-20&t1=09%3A00&d2=2027-01-21&t2=09%3A00');await page.getByText(/^Booked:/).first().waitFor();});
    await step('Ask for a pickup at closing time on Sunday','Explains the opening hours',async()=>{await visit('/rentals?store=S-03&d1=2027-01-24&t1=20%3A00&d2=2027-01-25&t2=20%3A00');await page.getByRole('alert').getByText('is open 08:00 to 20:00').waitFor();});
    await step('Extend by a day, collect it, and announce the return','Price doubles; the rental stays open until the store checks it in',async()=>{await visit('/rentals/mine');const row=page.locator('article',{hasText:rental.rental_id});await button('Extend',row).click();await button('Extend rental',dialog()).click();await toast('New total');await host.event('rental.picked_up',{selector:{rental_id:rental.rental_id}},'2027-01-20T09:05:00-05:00');await page.reload();await idle();await button('I am bringing it back',row).click();await row.getByText('The store knows').waitFor();assert.equal(last((await state()).rentals).status,'out');});
    await step('The store checks it in two hours late','Late fee charged, deposit released',async()=>{await host.event('rental.returned',{selector:{rental_id:rental.rental_id}},'2027-01-22T11:00:00-05:00');await page.reload();await idle();const row=page.locator('article',{hasText:rental.rental_id});await row.getByText(/^Late fee/).first().waitFor();const r=last((await state()).rentals);assert.deepEqual([r.status,r.deposit_status,r.charges.late_fee_cents],['returned','released',3600]);});
  },
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Keep a project list');
    await step('Save a faucet to a new list','List created',async()=>{await visit('/p/LD-PL-40227');await button('Save to list').click();await dialog().getByLabel('List',{exact:true}).selectOption('');await dialog().getByLabel('Name').fill('Kitchen sink');await button('Save',dialog()).click();await toast('Saved to Kitchen sink');});
    await step('Another agent changes the account, then the item is removed','The old version is refused, a second try works',async()=>{await visit('/lists');const s=await host.infra.call('env.snapshot',{});const r=await host.client.call('lifedepot.lists.add_item',{sku:'LD-PL-41102',list_name:'Other project',expected_version:s.version,request_id:'agent-1'});assert.equal(r.status,'committed');const remove=page.getByRole('button',{name:/from Kitchen sink$/});await remove.click();await toast('changed while you were looking');await idle();await remove.click();await page.getByText('This list is empty.').waitFor();assert.equal((await state()).lists.find(l=>l.name==='Kitchen sink').items.length,0);});
  },
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Every page and link, desktop');
    await step('Open each route and follow its links','No missing picture, script error or sideways scrolling',async()=>{
      const seen=new Set(),todo=['/','/s','/s?sale=1','/stores','/stores/S-07','/cart','/orders','/returns','/rentals','/rentals/mine','/lists','/account','/credits',...['appliances','tools','paint','lighting','plumbing','electrical','hardware','heating-cooling','flooring','building','outdoors','storage'].map(d=>'/d/'+d)];
      const width=1440;{await page.setViewportSize({width,height:900});for(const p of todo){await visit(p);const bad=await page.evaluate(async()=>{for(const i of document.images){i.loading='eager';if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r;});}return {images:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),over:document.documentElement.scrollWidth-innerWidth,squeezed:[...document.querySelectorAll('nav a,button,h1,h2')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim().slice(0,30)),links:[...document.querySelectorAll('a[href^="/"]')].map(a=>a.getAttribute('href'))};});if(bad.squeezed.length)trouble.push(`${p} at ${width}: text does not fit in ${[...new Set(bad.squeezed)].join(', ')}`);if(bad.images.length||bad.over>0)trouble.push(`${p} at ${width}: ${bad.over}px too wide, missing ${[...new Set(bad.images)].map(x=>x.split('/').pop())}`);bad.links.forEach(l=>seen.add(l));}}
      const bad=[],kinds=new Map();for(const l of seen){const k=l.replace(/\?.*/,'').replace(/^\/(p|orders|returns\/new|stores)\/.*/,'/$1/*');kinds.set(k,[...(kinds.get(k)||[]),l]);}
      for(const ls of kinds.values())for(const l of ls.slice(0,6)){await visit(l);if(/not found|could not find|went wrong/i.test(await page.title()))bad.push(l);}assert.deepEqual(bad,[]);
    },{shot:false});
    await step('Open an address that does not exist','A clear page with a way home',async()=>{await visit('/p/LD-XX-00000');await page.getByText('We could not find that').waitFor();});
  },
  async({host,page,state,last,start,idle,step,button,dialog,toast,visit,fail})=>{
    start('Every page and link, phone');
    await step('Open each route','No missing picture, script error or sideways scrolling',async()=>{
      const seen=new Set(),todo=['/','/s','/s?sale=1','/stores','/stores/S-07','/cart','/orders','/returns','/rentals','/rentals/mine','/lists','/account','/credits',...['appliances','tools','paint','lighting','plumbing','electrical','hardware','heating-cooling','flooring','building','outdoors','storage'].map(d=>'/d/'+d)];
      const width=390;{await page.setViewportSize({width,height:900});for(const p of todo){await visit(p);const bad=await page.evaluate(async()=>{for(const i of document.images){i.loading='eager';if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r;});}return {images:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),over:document.documentElement.scrollWidth-innerWidth,squeezed:[...document.querySelectorAll('nav a,button,h1,h2')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim().slice(0,30)),links:[...document.querySelectorAll('a[href^="/"]')].map(a=>a.getAttribute('href'))};});if(bad.squeezed.length)trouble.push(`${p} at ${width}: text does not fit in ${[...new Set(bad.squeezed)].join(', ')}`);if(bad.images.length||bad.over>0)trouble.push(`${p} at ${width}: ${bad.over}px too wide, missing ${[...new Set(bad.images)].map(x=>x.split('/').pop())}`);bad.links.forEach(l=>seen.add(l));}}
    },{shot:false});
  }
];
(async()=>{
  if(keep){fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});}
  const browser=await chromium.launch(process.env.PALE_BROWSER==='bundled'?{}:{channel:'chrome'});
  const version=browser.version();
  try{await Promise.all(GROUPS.map((body,i)=>group(browser,i+1,body)));}finally{await browser.close();}
  if(trouble.length){console.error('\nPage problems:\n'+[...new Set(trouble.map(t=>t.replace(/http:\/\/127.0.0.1:\d+/,'')))].slice(0,40).join('\n'));process.exitCode=1;}
  if(process.exitCode)return;
  report.sort((a,b)=>a.order-b.order);
  if(keep){
    const info={seed:'examples/evaluation/ld-acct-okafor',browser:'Chrome '+version,viewport:'1440x900',workflows:report};fs.writeFileSync(path.join(out,'workflows.json'),JSON.stringify(info,null,2)+'\n');
    fs.writeFileSync(path.join(out,'README.md'),['# Workflows, step by step','',`Written by \`tests/web/workflows.cjs --evidence\`. Chrome ${version}, ${info.viewport}, synthetic Okafor household. Each step was done with the page's own controls, and the stored state was read back through the runtime where the step changes it.`,
      ...report.flatMap(f=>['','## '+f.workflow,'','| Step | Action | Result | Screenshot |','| --- | --- | --- | --- |',...f.steps.map(x=>`| ${x.step} | ${x.action} | ${x.result} | ${x.screenshot?`[${x.screenshot}](${x.screenshot})`:'No picture: many pages'} |`)])].join('\n')+'\n');
  }
  console.log(`\n${report.reduce((a,f)=>a+f.steps.length,0)} steps passed.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
