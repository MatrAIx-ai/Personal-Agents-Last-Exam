'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const app='refund-only-returns',out=process.env.PALE_EVIDENCE_DIR;
let p,h,i,g,b,sequence=0;
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});p=prepare(path.join(__dirname,'..'));h=await start({app:p.app,registry:p.registry,run:'refund-review-dec28',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'review-verifier',{registry:p.registry});
 g=new Client(p.app,'agent',h.run,h.stateDir,'other-order-actor',{registry:p.registry});await Promise.all([i.initialize(),g.initialize()]);
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,chromiumSandbox:process.env.CHROMIUM_NO_SANDBOX!=='1'});
 const snap=()=>i.call('env.snapshot'),expect=(r,s)=>{a.equal(r.status,s,JSON.stringify(r));return r;};
 const write=async(n,args)=>expect(await g.call(app+'.'+n,{...args,expected_version:(await snap()).version,request_id:'write-'+(++sequence)}),'committed');
 const advance=async(virtual_now)=>expect(await i.call('env.advance_time',{virtual_now,expected_version:(await snap()).version,request_id:'time-'+(++sequence)}),'committed');
 const reset=async()=>expect(await i.call('env.reset',{expected_version:(await snap()).version}),'ready');
 for(const width of [1280,390]){
 const page=await b.newPage({viewport:{width,height:width===390?844:900},locale:'en-US',timezoneId:'UTC'});
 const btn=n=>page.getByRole('button',{name:n,exact:true}),lookup=()=>page.getByRole('textbox',{name:'Order number'});
 const visible=s=>page.getByText(s,{exact:true}).first().waitFor(),title=n=>page.getByRole('heading',{name:n,level:2,exact:true}).waitFor();
 const open=async(id='10421')=>{await page.goto(h.url+'/#page=lookup');await lookup().fill(id);await btn('Find order').click();await title('Order detail');await btn('Refresh status').waitFor();};
 const shot=async name=>{if(out)await page.screenshot({path:path.join(out,width+'-'+name+'.png'),fullPage:true});};
 const feedback=s=>page.getByRole('status').getByText(s,{exact:true}).waitFor();
 const request=async state=>{const rows=(await snap()).snapshot.data.requests.filter(r=>r.order_id==='order-1'&&r.status===state);a.equal(rows.length,1);return rows[0];};
 const mutate=async mode=>{if(mode==='clock')await advance(new Date(Date.parse((await snap()).snapshot.virtual_now)+60000).toISOString());else{const draft=(await snap()).snapshot.data.requests.find(r=>r.order_id==='order-2'&&r.status==='draft');if(draft)await write('discard_preview',{refund_request_id:draft.id});else await write('prepare_preview',{order_id:'order-2'});}};
 await page.goto(h.accessUrl);await lookup().waitFor();
 for(const mode of ['clock','other-order']){
  await reset();await open();await mutate(mode);await btn('Prepare refund preview').click();await title('Request review');await btn('Confirm refund request').waitFor();await request('draft');if(mode==='clock')await shot('preview-separated');
  await mutate(mode);await btn('Confirm refund request').click();await feedback('Refund request submitted.');const confirmed=await request('confirmed');
  await btn('Cancel request…').click();await mutate(mode);await btn('Confirm cancellation').click();await feedback('Refund request cancelled.');
  a.equal((await snap()).snapshot.data.requests.find(r=>r.id===confirmed.id).status,'cancelled');console.log(JSON.stringify({width,scenario:'scope-'+mode,actions:3,pass:true}));
 }
 // Genuine same-order competing preview and actual deadline crossing must refuse.
 await reset();await open();await write('prepare_preview',{order_id:'order-1'});await btn('Prepare refund preview').click();await visible('This order has changed. Refresh to see the latest details.');
 a.ok(await btn('Prepare refund preview').isDisabled());a.equal(await page.evaluate(()=>document.activeElement.textContent),'This order has changed. Refresh to see the latest details.');await shot('same-order-refused');
 await btn('Refresh status').focus();await page.keyboard.press('Enter');await btn('Review preview').waitFor();a.equal(await btn('Refresh status').evaluate(e=>document.activeElement===e),true);await request('draft');
 await reset();await open('10422');await btn('Review preview').click();await btn('Confirm refund request').waitFor();await advance('2026-01-10T10:00:01Z');await btn('Confirm refund request').click();await visible('This request has changed. Refresh to see the latest status.');a.equal((await snap()).snapshot.data.requests.find(r=>r.id==='request-1').status,'draft');
 await btn('Refresh status').click();await visible('Return deadline passed');a.equal(await btn('Confirm refund request').count(),0);
 await btn('Discard preview').click();await feedback('Preview discarded. No refund request was submitted.');await btn('View request 1 · discarded preview').click();await visible('This preview was never submitted. The return deadline has passed.');
 console.log(JSON.stringify({width,scenario:'same-order-guards-and-expired-discard',pass:true}));
 // Offline reads: no mutations, same route retry, actual transport failure and no false session end.
 await reset();await open();const before=(await snap()).snapshot.data;
 await page.route('**/api/call',r=>r.abort('internetdisconnected'));
 await btn('Refresh status').click();await visible('Could not connect to the returns portal. Check your connection and retry.');a.match(page.url(),/#page=order&order=order-1/);await btn('Retry').waitFor();await shot('offline-retry');
 await page.unroute('**/api/call');await btn('Retry').click();await btn('Prepare refund preview').waitFor();a.deepEqual((await snap()).snapshot.data,before);
 await btn('Prepare refund preview').click();await btn('Discard preview').click();await feedback('Preview discarded. No refund request was submitted.');
 await page.route('**/api/call',r=>r.abort('internetdisconnected'));await btn('View request 2 · discarded preview').click();await visible('Could not connect to the returns portal. Check your connection and retry.');await btn('Retry').waitFor();
 await page.unroute('**/api/call');await btn('Retry').click();await visible('Discarded preview');
 await page.route('**/api/call',r=>r.abort('internetdisconnected'));await btn('Back').click();await visible('Could not connect to the returns portal. Check your connection and retry.');await btn('Retry').waitFor();
 await page.unroute('**/api/call');await btn('Retry').click();await btn('Prepare refund preview').waitFor();
 await page.goto(h.url+'/#page=lookup');await lookup().fill('10421');await page.route('**/api/call',r=>r.abort('internetdisconnected'));await btn('Find order').click();await visible('Could not connect to the returns portal. Check your connection and retry.');a.equal(await lookup().inputValue(),'10421');
 await page.unroute('**/api/call');await btn('Find order').click();await btn('Refresh status').waitFor();
 await page.route('**/session',r=>r.abort('internetdisconnected'));await page.reload();await visible('Could not connect to the returns portal. Check your connection and retry.');a.equal(await page.getByText('Your session has ended. Open the returns portal link again.').count(),0);
 await page.unroute('**/session');await btn('Retry connection').click();await btn('Refresh status').waitFor();
 console.log(JSON.stringify({width,scenario:'offline-read-retry',actions:5,pass:true}));
 // Deliver the real write to the Host but deliberately lose its committed answer.
 // The retry must reuse the *exact* request ID/version, even after stale rebasing.
 const lost=async(op,label,after)=>{
  const payloads=[];let lostCommit=false;
  await page.route('**/api/call',async route=>{
   const body=route.request().postDataJSON();
   if(body.name!==app+'.'+op){await route.continue();return;}
   payloads.push(body.arguments);
   const response=await route.fetch();const result=await response.json();
   if(result.status==='committed'&&!lostCommit){lostCommit=true;await route.abort('internetdisconnected');}
   else await route.fulfill({response});
  });
  const initial=(await snap()).version;
  await btn(label).click();await btn('Retry '+label).waitFor();a.equal((await snap()).version.revision,initial.revision+1);
  await btn('Retry '+label).click();await after();await page.unroute('**/api/call');
  a.ok(lostCommit);a.deepEqual(payloads.at(-1),payloads.at(-2));a.equal((await snap()).version.revision,initial.revision+1);
 };
 await reset();await open();await mutate('clock');
 await lost('prepare_preview','Prepare refund preview',()=>btn('Confirm refund request').waitFor());await request('draft');
 await lost('confirm_request','Confirm refund request',()=>feedback('Refund request submitted.'));await request('confirmed');
 await btn('Cancel request…').click();await lost('cancel_request','Confirm cancellation',()=>feedback('Refund request cancelled.'));
 await reset();await open();await btn('Prepare refund preview').click();await btn('Discard preview').waitFor();
 await lost('discard_preview','Discard preview',()=>feedback('Preview discarded. No refund request was submitted.'));
 console.log(JSON.stringify({width,scenario:'lost-commit-acknowledgement',actions:4,pass:true}));
 // Equal-time history and same order photo return.
 await reset();await open();for(let k=0;k<3;k++){const q=await write('prepare_preview',{order_id:'order-1'});await write('discard_preview',{refund_request_id:q.request.id});}
 await btn('Refresh status').click();await btn('View request 4 · discarded preview').waitFor();
 const labels=await page.getByLabel('My returns').locator('button').allTextContents();a.deepEqual(labels.slice(0,3),['View request 4 · discarded preview','View request 3 · discarded preview','View request 2 · discarded preview']);await shot('newest-returns-first');
 // Flood scroll handlers before navigating to a request and restore actual position.
 await btn('View request 2 · discarded preview').scrollIntoViewIfNeeded();await page.evaluate(()=>{for(let j=0;j<250;j++)window.dispatchEvent(new Event('scroll'));});
 const scroll=await page.evaluate(()=>window.scrollY);a.ok(scroll>0);
 await btn('View request 2 · discarded preview').click();await title('Request status');await btn('Refresh status').waitFor();await btn('Back').click();await btn('View request 2 · discarded preview').waitFor();a.ok(Math.abs(await page.evaluate(()=>window.scrollY)-scroll)<3);
 await page.getByRole('link',{name:'Photo credit: Arduino® UNO R4 Minima'}).click();await page.getByRole('heading',{name:'Product photo credits'}).waitFor();await page.getByRole('link',{name:'Back to returns portal'}).click();await btn('Refresh status').waitFor();a.match(page.url(),/#page=order&order=order-1/);
 // The lookup's draft belongs to the history entry, not the last opened order.
 await page.goto(h.url+'/#page=lookup');await lookup().fill('10421');await btn('Find order').click();await btn('Refresh status').waitFor();await btn('Back').click();await lookup().waitFor();await lookup().fill('10422');await page.goForward();await btn('Refresh status').waitFor();await page.goBack();await lookup().waitFor();a.equal(await lookup().inputValue(),'10422');
 // A discarded preview must explain an existing active request, not promise another.
 await open();await write('prepare_preview',{order_id:'order-1'}).then(r=>write('confirm_request',{refund_request_id:r.request.id}));await btn('Refresh status').click();await btn('View request 4 · discarded preview').click();await visible('This preview was never submitted. An active request already exists. View the current request from the order.');
 console.log(JSON.stringify({width,scenario:'history-scroll-focus-credit-draft-active-request',pass:true}));
 await page.close();
 }
 console.log('PASS: Dec28 review, two widths, all scoped/retry/history guards');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await g?.close();await i?.close();await h?.close();p?.cleanup()});
