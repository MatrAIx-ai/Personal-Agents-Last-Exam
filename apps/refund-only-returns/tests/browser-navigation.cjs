'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const width=Number(process.env.PALE_BROWSER_WIDTH||1280),viewport={width,height:Number(process.env.PALE_BROWSER_HEIGHT || (width===390?844:900))};
const out=process.env.PALE_NAV_EVIDENCE_DIR;
let p,h,i,b;
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});
 p=prepare(path.join(__dirname,'..'));
 h=await start({app:p.app,registry:p.registry,run:'refund-browser-navigation',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'navigation-verifier',{registry:p.registry});await i.initialize();
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:true});
 const ctx=await b.newContext({viewport,locale:'en-US',timezoneId:'UTC'});
 const errors=[],cases=[];
 function watch(page){page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push('request: '+r.method()+' '+new URL(r.url()).pathname+' '+r.failure()?.errorText);});
  page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+': '+new URL(r.url()).pathname);});
  return page;}
 const page=watch(await ctx.newPage());
 const btn=(name,page2=page)=>page2.getByRole('button',{name,exact:true});
 const title=(name,page2=page)=>page2.getByRole('heading',{level:2,name,exact:true});
 const status=page.getByRole('status');
 const snap=()=>i.call('env.snapshot');
 const look=async id=>{const input=page.getByRole('textbox',{name:'Order number'});await input.fill(id);await btn('Find order').click();};
 const route=(page2=page)=>new URL(page2.url()).hash;
 const verifyRoute=async(name,query,indicator,page2=page)=>{
  await title(name,page2).waitFor();await page2.getByText(indicator,{exact:true}).first().waitFor();
  a.equal(route(page2),query);a.equal(await page2.title(),name+' · Paperfield Goods');
 };
 const facts=process.env.PALE_LAYOUT_JS?fs.readFileSync(process.env.PALE_LAYOUT_JS,'utf8'):null;
 const factsOut={};
 const verifyProductImage=async(label,p=page)=>{ const img=p.getByRole('img',{name:label,exact:true}); await img.waitFor(); a.ok(await img.evaluate(async el=>{await el.decode(); return el.naturalWidth>80&&el.naturalHeight>80;}),label); };
 const capture=async (key,action)=>{
  const s=await snap();cases.push({key,action,view:route(),version:s.version,business:s.snapshot.data.requests.map(r=>[r.id,r.status])});
  a.doesNotMatch(await page.locator('#app').innerText(), /demonstration|test shopper|simulated|no (real )?payment|does not issue a payment|nothing has been submitted/i);
  for(const img of await page.locator('img.item-art').all()) await img.evaluate(el=>el.decode());
  if(!out)return;
  const file=key+'.jpg';await page.screenshot({type:'jpeg',quality:80,fullPage:true,path:path.join(out,file),animations:'disabled'});
  if(facts){
   const data=await page.evaluate('('+facts+')()');
   delete data.url;Object.assign(data,{url:route(),shot:file});factsOut[key]=data;
  }
 };
 const direct=async(name,query,indicator)=>{
  const fresh=watch(await ctx.newPage());
  try{await fresh.goto(h.url+'/'+query);await verifyRoute(name,query,indicator,fresh);}
  finally{await fresh.close();}
 };
 const lookup='#page=lookup',order='#page=order&order=order-1',review='#page=review&order=order-1&request=RR-1',result='#page=status&order=order-1&request=RR-1';
 await page.goto(h.accessUrl);
 await verifyRoute('Order lookup',lookup,'Find order');
 a.ok(!page.url().includes('access='));a.doesNotMatch(await page.locator('#app').innerText(),/\bnull\b/);
 await capture('lookup','Open an empty order lookup using host access URL');
 await page.reload();await verifyRoute('Order lookup',lookup,'Find order');await direct('Order lookup',lookup,'Find order');
 await look('#10421');await verifyRoute('Order detail',order,'Arduino® UNO R4 Minima');
 await verifyProductImage('Arduino® UNO R4 Minima');
 a.equal(await page.locator('svg.item-art').count(),0);
 const initial=await snap();
 await capture('order','Lookup eligible order');
 await page.reload();await verifyRoute('Order detail',order,'Arduino® UNO R4 Minima');
 await direct('Order detail',order,'Arduino® UNO R4 Minima');
 const aliasOrder=watch(await ctx.newPage());
 try{await aliasOrder.goto(h.url+'/#page=order&order=10421');await verifyRoute('Order detail',order,'Arduino® UNO R4 Minima',aliasOrder);}
 finally{await aliasOrder.close();}
 await page.goBack();await verifyRoute('Order lookup',lookup,'Find order');
 await page.goForward();await verifyRoute('Order detail',order,'Arduino® UNO R4 Minima');
 a.deepEqual((await snap()).snapshot.data,initial.snapshot.data);
 await page.goto(h.url+'/#page=order&order=10421');await verifyRoute('Order detail',order,'Prepare refund preview');
 await btn('Prepare refund preview').click();await verifyRoute('Request review',review,'Confirm refund request');
 a.equal(await page.getByRole('list',{name:'Return steps'}).count(),0);
 a.equal(await status.isVisible(),false);
 await capture('review','Prepare draft; inspect it without submitting');
 const held=(await snap()).snapshot.data;
 a.equal(held.requests.find(r=>r.id==='RR-1').status,'draft');
 await page.reload();await verifyRoute('Request review',review,'Discard preview');
 await direct('Request review',review,'Confirm refund request');
 const aliasPreview=watch(await ctx.newPage());
 try{
  await aliasPreview.goto(h.url+'/#page=order&order=10421');await verifyRoute('Order detail',order,'Review preview',aliasPreview);
  await btn('Review preview',aliasPreview).click();await verifyRoute('Request review',review,'Confirm refund request',aliasPreview);
  await aliasPreview.goto(h.url+'/#page=review&order=10421&request=RR-1');await verifyRoute('Request review',review,'Confirm refund request',aliasPreview);
 }finally{await aliasPreview.close();}
 await page.goBack();await verifyRoute('Order detail',order,'Review preview');
 await page.goForward();await verifyRoute('Request review',review,'Confirm refund request');
 a.deepEqual((await snap()).snapshot.data,held);
 await btn('Confirm refund request').click();await verifyRoute('Request status',result,'Confirmed');
 const steps=page.getByLabel('What happens after submission');
 await steps.getByRole('heading',{name:'Request submitted',exact:true}).waitFor();
 await steps.getByRole('heading',{name:'Awaiting dispatch',exact:true}).waitFor();
 await steps.getByRole('heading',{name:'Refund destination',exact:true}).waitFor();
 await capture('status','Confirm once; inspect the submitted, dispatch and refund-destination cards');
 await page.reload();await verifyRoute('Request status',result,'Confirmed');
 await direct('Request status',result,'Confirmed');
 await page.goBack();await verifyRoute('Order detail',order,'My returns');
 a.equal(await btn('Confirm refund request').count(),0);a.equal(await btn('Review preview').count(),0);
 await page.goForward();await verifyRoute('Request status',result,'Confirmed');
 await capture('confirm-history-replaced','A single Back returns to the order and a single Forward opens confirmed status');
 const confirmed=(await snap()).snapshot.data;
 a.equal(confirmed.requests.find(r=>r.id==='RR-1').status,'confirmed');
 a.equal(confirmed.requests.filter(r=>r.id==='RR-1').length,1);
 await btn('Cancel request…').click();await page.getByText('Cancel this refund request?',{exact:true}).waitFor();
 await btn('Keep request').click();await verifyRoute('Request status',result,'Confirmed');
 a.deepEqual((await snap()).snapshot.data,confirmed);
 await btn('Cancel request…').click();
 await capture('cancellation-open','Tab A opens the cancellation prompt while the request is confirmed');
 const other=watch(await ctx.newPage());
 try{
  await other.goto(h.url+'/'+result);
  await verifyRoute('Request status',result,'Confirmed',other);
  await btn('Cancel request…',other).click();await btn('Confirm cancellation',other).click();
  await other.getByRole('status').getByText('Refund request cancelled.',{exact:true}).waitFor();
  const authoritative=await snap();
  a.equal(authoritative.snapshot.data.requests.find(r=>r.id==='RR-1').status,'cancelled');
  if(out)await other.screenshot({type:'jpeg',quality:80,fullPage:true,path:path.join(out,'cancellation-other-tab.jpg'),animations:'disabled'});
  await btn('Confirm cancellation').click();
  await page.getByText('This request has changed. Refresh to see the latest status.',{exact:true}).waitFor();
  a.ok(await btn('Confirm cancellation').isDisabled());
  const afterOldClick=await snap();
  a.deepEqual(afterOldClick.version,authoritative.version);
  a.deepEqual(afterOldClick.snapshot.data,authoritative.snapshot.data);
  await capture('cancellation-stale','Tab A receives stale-version warning; independent Core version and business state unchanged');
  await btn('Refresh status').click();
  await verifyRoute('Request status',result,'Cancelled');
  a.equal(await btn('Cancel request…').count(),0);
  await capture('cancelled','Tab A refreshes and displays the cancellation recorded once by Tab B');
 }finally{await other.close();}
 const cancelled=(await snap()).snapshot.data;a.equal(cancelled.requests.find(r=>r.id==='RR-1').status,'cancelled');
 await page.reload();await verifyRoute('Request status',result,'Cancelled');a.equal(await btn('Cancel request…').count(),0);
 await direct('Request status',result,'Cancelled');a.deepEqual((await snap()).snapshot.data,cancelled);
 const aliasRequest=watch(await ctx.newPage());
 try{
  await aliasRequest.goto(h.url+'/#page=order&order=10421');await verifyRoute('Order detail',order,'My returns',aliasRequest);
  await aliasRequest.getByRole('button',{name:/^View request 2 · cancelled/}).click();
  await verifyRoute('Request status',result,'Cancelled',aliasRequest);
  await aliasRequest.goto(h.url+'/#page=status&order=10421&request=RR-1');await verifyRoute('Request status',result,'Cancelled',aliasRequest);
 }finally{await aliasRequest.close();}
 await btn('Back').click();await verifyRoute('Order detail',order,'My returns');
 const cancelledButtons=page.getByRole('button',{name:/^View request [12] · cancelled/});
 a.equal(await cancelledButtons.count(),2);
 a.notEqual(await cancelledButtons.nth(0).innerText(),await cancelledButtons.nth(1).innerText());
 await cancelledButtons.first().click();await verifyRoute('Request status',result,'Cancelled');
 await page.goto(h.url+'/#page=status&order=order-2&request=RR-1');
 await page.getByRole('alert').getByText('No matching refund request was found for this order.').waitFor();
 a.equal(await page.getByText('Arduino® UNO R4 Minima',{exact:true}).count(),0);
 a.deepEqual((await snap()).snapshot.data,cancelled);
 await page.goto(h.url+'/#page=not-a-view&order=order-1');await verifyRoute('Order lookup',lookup,'Find order');
 const share=new URL(h.accessUrl);share.hash+='&page=status&order=order-1&request=RR-1';
 const brandNew=watch(await b.newPage({viewport}));
 try{await brandNew.goto(share.href);await verifyRoute('Request status',result,'Cancelled',brandNew);a.ok(!brandNew.url().includes('access='));}
 finally{await brandNew.close();}
 a.deepEqual((await snap()).snapshot.data,cancelled);
 const checkedProductPhotos=[];
 const fixture=require('../fixtures/minimal.json');
 for(const o of fixture.orders){
  await page.goto(h.url+'/#page=order&order='+o.id);
  await verifyRoute('Order detail','#page=order&order='+o.id,o.item_name);
  await verifyProductImage(o.item_name);
  checkedProductPhotos.push(o.item_name);
 }
 const credits=require('../gui/photos/credits.json');
 const checkedFiles=[];
 for(const credit of credits){
  const res=await ctx.request.get(h.url+'/photos/'+credit.asset);
  a.equal(res.status(),200);
  const digest=require('node:crypto').createHash('sha256').update(await res.body()).digest('hex');
  a.equal(digest,credit.sha256);
  checkedFiles.push(credit.asset);
 }
 a.deepEqual((await snap()).snapshot.data,cancelled);
 // Public same-origin credits, including their return path.
 await page.goto(h.url+'/'+order);
 await verifyRoute('Order detail',order,'Arduino® UNO R4 Minima');
 await page.getByRole('link',{name:'Photo credit: Arduino® UNO R4 Minima'}).click();
 await page.getByRole('heading',{name:'Product photo credits'}).waitFor();
 await page.getByRole('heading',{name:'Paperfield Goods'}).waitFor();
 a.equal(await page.locator('a[href*="/products/"]').count(),0);
 a.equal(await page.getByRole('link',{name:'Photograph',exact:true}).count(),21);
 a.equal(await page.getByRole('link',{name:'CC BY-SA 4.0'}).count(),21);
 a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
 a.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(247, 244, 255)');
 if(out)await page.screenshot({type:'jpeg',quality:80,fullPage:true,path:path.join(out,'credits.jpg'),animations:'disabled'});
 const returnURL=await page.getByRole('link',{name:'Back to returns portal'}).getAttribute('href');
 await page.getByRole('link',{name:'Back to returns portal'}).click();
 await verifyRoute('Order detail',new URL(returnURL,h.url).hash,'My returns');
 await btn('Back').click();await verifyRoute('Order lookup',lookup,'Find order');
 // An independent profile without the session cookie sees a shopper-facing error.
 const unbound=await b.newPage({viewport});
 try{
  await unbound.goto(h.url+'/'+order);
  const error=unbound.getByRole('alert',{name:''}).filter({hasText:'Your session has ended. Open the returns portal link again.'});
  await error.waitFor();
  a.equal(await error.evaluate(e=>getComputedStyle(e).color),'rgb(154, 38, 56)');
  a.equal(await unbound.locator('.result:visible').count(),0);
  a.equal(await unbound.title(),'Order lookup · Paperfield Goods');
  a.doesNotMatch(await unbound.locator('#app').innerText(),/Web Host/);
  if(out)await unbound.screenshot({type:'jpeg',quality:80,fullPage:true,path:path.join(out,'session-ended.jpg'),animations:'disabled'});
 }finally{await unbound.close();}
 await look('#10421');await btn('Prepare refund preview').waitFor();
 let now=await snap();
 a.equal((await i.call('env.advance_time',{expected_version:now.version,request_id:'order-clock-change',virtual_now:'2026-01-10T09:10:00Z'})).status,'committed');
 const stale=await snap();
 await btn('Prepare refund preview').click();
 await title('Request review').waitFor();await btn('Confirm refund request').waitFor();
 a.equal((await snap()).version.revision,stale.version.revision+1);
 await capture('order-rebased','The order clock changes without affecting eligibility; the preview commits once.');
 await title('Request review').waitFor();await btn('Discard preview').waitFor();
 now=await snap();
 const draft=now.snapshot.data.requests.find(x=>x.status==='draft'&&x.order_id==='order-1');
 a.equal(draft.created_at,'2026-01-10T09:10:00Z');
 a.equal((await i.call('env.advance_time',{expected_version:now.version,request_id:'discard-clock-change',virtual_now:'2026-01-10T09:25:00Z'})).status,'committed');
 await btn('Refresh status').click();await btn('Discard preview').click();
 await status.getByText('Preview discarded. No refund request was submitted.').waitFor();
 const readback=(await snap()).snapshot.data.requests.find(x=>x.id===draft.id);
 a.equal(readback.resolved_at,'2026-01-10T09:25:00Z');
 await page.getByLabel('My returns').getByText('Jan 10, 2026 · 9:25 AM UTC',{exact:true}).waitFor();
 await capture('discard-history-time','Discard after the clock advances, then inspect the My returns timestamp');
 await btn('View request '+draft.attempt+' · discarded preview').click();
 const progress=page.getByRole('list',{name:'Return progress'});
 await progress.getByText('Jan 10, 2026 · 9:10 AM UTC',{exact:true}).waitFor();
 await progress.getByText('Jan 10, 2026 · 9:25 AM UTC',{exact:true}).waitFor();
 await capture('discard-progress-time','The terminal step and independent Core state agree on the discard time');
 a.deepEqual(errors,[]);
 if(out){
  if(facts)fs.writeFileSync(path.join(out,'candidate-facts.json'),JSON.stringify(factsOut,null,2)+'\n');
  fs.writeFileSync(path.join(out,'navigation-checks.json'),JSON.stringify({browser:b.version(),viewport,console_errors:errors,checkedProductPhotos,checkedFiles,cases},null,2)+'\n');
 }
 console.log('PASS: all four routes reload and direct-open; actual browser back/forward, stale draft restoration, confirmed/cancelled readback, cancellation dismissal, cross-tab stale cancellation and unchanged Core version, mismatched route refusal, and fresh bound access link are verified through independent Core. All six smoke orders show their decoded product photos; every served catalogue photo matches its recorded SHA-256. Zero browser console errors or failed requests.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled([b?.close(),i?.close()]);await h?.close();p?.cleanup();});
