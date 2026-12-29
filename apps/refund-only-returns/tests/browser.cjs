'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const width=Number(process.env.PALE_BROWSER_WIDTH||1280),viewport={width,height:width===390?844:900},out=process.env.PALE_EVIDENCE_DIR,run='refund-browser';
let p,h,i,b;
async function main(){
 if(out)fs.mkdirSync(out,{recursive:true});
 p=prepare(path.join(__dirname,'..'));
 h=await start({app:p.app,registry:p.registry,run,profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'browser-verifier',{registry:p.registry});await i.initialize();
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:true});
 const page=await b.newPage({viewport,locale:'en-US',timezoneId:'Asia/Shanghai'}),errors=[],steps=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/content security policy/i.test(m.text()))errors.push(m.text());});
 const btn=name=>page.getByRole('button',{name,exact:true}),visible=txt=>page.getByText(txt,{exact:true}).waitFor(),status=page.getByRole('status'),field=page.getByLabel('Order number');
 const open=async id=>{for(let n=0;n<2&&!await field.isVisible();n++)await btn('Back').click();await field.fill(id);await field.press('Enter');};
 const accessibleView=async(view,navFocus=true)=>{
  const heading=page.getByRole('heading',{level:2,name:view,exact:true});await heading.waitFor();
  // The heading mounts before read_order/read_request resolves. Verify focus after the view renders.
  if(view!=='Order lookup')await btn('Refresh status').waitFor();
  a.equal(await page.title(),view+' · Paperfield Goods');
  a.equal(await page.getByRole('list',{name:'Return steps'}).count(),0);
  a.equal(await page.getByRole('navigation').locator('button').count(),view==='Order lookup'?0:1);
  if(navFocus)a.equal(await heading.evaluate(n=>document.activeElement===n),true);
 };
 const contrast=([r,g,b])=>[r,g,b].map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
  .reduce((sum,v,k)=>sum+v*[.2126,.7152,.0722][k],0);
 async function readable(){
  const metrics=await page.locator('#app').evaluate(root=>{
   const visible=Array.from(root.querySelectorAll('*')).filter(e=>e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
   return {minFont:Math.min(...visible.map(n=>parseFloat(getComputedStyle(n).fontSize))),
    noScroll:document.documentElement.scrollWidth<=window.innerWidth, colors:[...root.querySelectorAll('.quiet,.metadata-line span,.result,.form-error')].filter(e=>visible.includes(e)).map(e=>{
     let bg=e;while(bg&&getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)')bg=bg.parentElement;
     return [getComputedStyle(e).color,getComputedStyle(bg||root).backgroundColor];
    })};
  });
  a.ok(metrics.minFont>=12);a.equal(metrics.noScroll,true);
  for(const [fg,bg] of metrics.colors){
   const lum=v=>contrast(v.match(/[\d.]+/g).slice(0,3).map(Number));
   const [lo,hi]=[lum(fg),lum(bg)].sort((x,y)=>x-y);
   a.ok((hi+.05)/(lo+.05)>=4.5,fg+' on '+bg+' does not meet 4.5:1');
  }
 }
 async function twoCards(leftName){
  await readable();
  const left=await page.getByRole('region',{name:leftName}).boundingBox(),right=await page.getByRole('region',{name:'Refund summary'}).boundingBox();
  if(width>=620){a.equal(left.y,right.y);a.ok(right.x>left.x+left.width);a.ok(right.x+right.width-left.x>width*.70);}
  else{a.equal(left.x,right.x);a.ok(right.y>left.y+left.height);}
 }
 async function assertNoPayout(){
  const summary=page.getByRole('region',{name:'Refund summary'});
  await summary.getByText('No refund was issued.',{exact:true}).waitFor();
  a.doesNotMatch(await page.locator('#app').innerText(),/Refund total|Refund goes to|Refund destination|Original (card|digital wallet|store credit|payment method)/i);
  a.equal(await summary.locator('.amount').count(),0);
  a.equal(await btn('Cancel request…').count(),0);
 }
 async function assertAmount(){
  const summary=page.getByRole('region',{name:'Refund summary'});
  await summary.getByText('Refund total',{exact:true}).waitFor();
  await summary.getByText('Refund goes to',{exact:true}).waitFor();
  a.match(await summary.locator('.amount').innerText(),/€[0-9]/);
  a.doesNotMatch(await summary.innerText(),/No refund was issued/);
 }
 const snap=()=>i.call('env.snapshot'),base=await snap();
 const frame=async (slug,action,expected,check)=>{
  await readable();const s=await snap();a.equal(s.status,'ok');
  const observed=check(s.snapshot,s.version);
  const file=String(steps.length+1).padStart(2,'0')+'-'+slug+'.png';
  if(out)await page.screenshot({path:path.join(out,file),fullPage:true});
  steps.push({file,action,expected,observed,infra:{snapshot_call:'env.snapshot',version:s.version,virtual_now:s.snapshot.virtual_now}});
 };
 const noWrite=s=>{a.deepEqual(s.data,base.snapshot.data);return 'Baseline business data unchanged';};
 const reset=async()=>{a.equal((await i.call('env.reset',{expected_version:(await snap()).version})).status,'ready');const s=await snap();a.deepEqual(s.snapshot.data,base.snapshot.data);a.deepEqual(s.snapshot.receipts,{});a.equal(s.snapshot.virtual_now,base.snapshot.virtual_now);};
 const forward=async id=>{const s=await snap();a.equal((await i.call('env.advance_time',{expected_version:s.version,request_id:id,virtual_now:'2026-01-10T10:00:01Z'})).status,'committed');};
 await page.goto(h.accessUrl);await field.waitFor();
 await accessibleView('Order lookup',false);a.equal(await page.locator('p[role=status]').isVisible(),false);
 await frame('lookup','Open Web Host access link','Order lookup has a labeled order-number field and start action',noWrite);
 const icon=page.locator('link[rel="icon"]');
 a.equal(await icon.getAttribute('href'),'/favicon.svg');
 const favicon=await page.request.get(new URL('/favicon.svg',page.url()).href);
 a.equal(favicon.status(),200);a.match(favicon.headers()['content-type'],/^image\/svg\+xml/);
 a.ok(await icon.evaluate(async link=>{const image=new Image();image.src=link.href;await image.decode();return image.naturalWidth>0;}));
 for(const text of ['', '   ', '#']){
  await open(text);await visible('Enter your order number.');a.equal(await field.getAttribute('aria-invalid'),'true');
 }
 await readable();noWrite((await snap()).snapshot);
 if(out)await page.screenshot({path:path.join(out,'lookup-empty.png'),fullPage:true});
 await field.fill('1');a.equal(await field.getAttribute('aria-invalid'),null);a.equal(await page.locator('#order-error').textContent(),'');
 for(const text of ['bad?input','10 421','abc!!']){
  await open(text);await visible('That order number has the wrong format. Try a number like #10421.');a.equal(await field.getAttribute('aria-invalid'),'true');
 }
 await frame('malformed-number','Submit malformed order number','Inline message; no raw validator text and no state mutation',noWrite);
 await open('99999');await visible('No order matched that number in this account. Check it and try again.');
 await frame('not-found','Search for missing #99999','Field-level not-found message; no state mutation',noWrite);
 await open('#10423');await visible('Return deadline passed');await visible('The refund request window for this item has closed. Check your order confirmation or look up another order.');a.equal(await btn('Prepare refund preview').count(),0);await visible('No refund is available for this order.');a.equal(await page.getByText('Refund total',{exact:true}).count(),0);a.equal(await page.getByText('Refund goes to',{exact:true}).count(),0);
 await frame('expired-order','Find older order #10423','Expired with no preview button',noWrite);
 await open('#10424');await visible('Not eligible');await visible('This item is excluded by the store’s return policy. Check your order confirmation or look up a different order.');
 await frame('ineligible-order','Find policy-excluded order','Reason and next action are shown, with no preview action',noWrite);
 await open('# 10421');await visible('Arduino® UNO R4 Minima');await accessibleView('Order detail');await visible('Order total');await visible('My returns');await visible('Quantity 1 · €22.00 each');
 a.match(await page.locator('article').innerText(),/€22\.00/);
 a.doesNotMatch(await page.locator('article').innerText(),/2025-12-14T09:/);
 a.match(await page.getByRole('region',{name:'Order summary'}).innerText(),/5:00 PM/);
 await frame('order-detail','Find #10421','Item, amount, formatted dates and eligibility visible; read only',noWrite);
 for(let pass=0;pass<2;pass++){
  await btn('Prepare refund preview').click();await page.getByRole('heading',{name:'Request review',exact:true}).waitFor();
  const id='RR-'+(pass+1);
  await accessibleView('Request review');await twoCards('Order summary');await visible('Item subtotal');await visible('Refund total');await visible('Refund goes to');
  const button=await btn('Confirm refund request').boundingBox(),summary=await page.getByRole('region',{name:'Refund summary'}).boundingBox();
  a.ok(button.width>summary.width-54);a.ok(button.height>=44);
  await frame('discard-'+pass+'-preview','Open refund preview '+(pass+1),'New draft; no confirmed request',s=>{a.equal(s.data.requests.find(r=>r.id===id).status,'draft');return id+' draft';});
  await btn('Discard preview').click();await status.getByText('Preview discarded. No refund request was submitted.').waitFor();
  await frame('discard-'+pass+'-result','Discard preview','Draft becomes discarded without a confirmed request',s=>{a.equal(s.data.requests.find(r=>r.id===id).status,'discarded');a.equal(s.data.requests.filter(r=>r.order_id==='order-1'&&r.status==='confirmed').length,0);return id+' discarded; confirmed count 0';});
  await btn('View request '+(pass+2)+' · discarded preview').click();
  await assertNoPayout();
  await btn('Back').click();await btn('Prepare refund preview').waitFor();
 }
 for(let pass=0;pass<2;pass++){
  await reset();
  await open('#10422');await btn('Review preview').click();await btn('Confirm refund request').waitFor();
  if(!pass)await frame('cutoff-before','Review seeded draft for #10422','Eligible before advancing to the deadline',noWrite);
  await forward('browser-cutoff');
  await btn('Confirm refund request').click();await visible('This request has changed. Refresh to see the latest status.');
  if(!pass)await frame('cutoff-stale','After Infra advances clock, click old confirmation','Inline stale rejection; draft remains unchanged',noWrite);
  await btn('Refresh status').click();await visible('Return deadline passed');a.equal(await btn('Confirm refund request').count(),0);
  if(!pass)await frame('cutoff-refreshed','Refresh after stale denial','Expired and no confirm control; business records unchanged',noWrite);
  a.deepEqual((await snap()).snapshot.data,base.snapshot.data);
 }
 await reset();
 await open('#10421');
 for(let pass=0;pass<2;pass++){
  await btn('Prepare refund preview').click();await btn('Confirm refund request').click();
  await status.getByText('Refund request submitted.').waitFor();
  await accessibleView('Request status');await twoCards('Request progress');await visible('What happens next');await visible('Return deadline');
  await visible('Submitted');await page.getByRole('list',{name:'Return progress'}).getByText('Awaiting dispatch',{exact:true}).waitFor();await visible('You can cancel this request before dispatch.');
  const id='RR-'+(pass+1);
  await assertAmount();
  await frame('cancel-'+pass+'-confirmed','Confirm the '+(pass+1)+' refund request','Current request is confirmed',s=>{a.equal(s.data.requests.find(r=>r.id===id).status,'confirmed');return id+' confirmed';});
  await btn('Cancel request…').click();
  await frame('cancel-'+pass+'-prompt','Open cancellation confirmation','Prompt visible; request still confirmed',s=>{a.equal(s.data.requests.find(r=>r.id===id).status,'confirmed');return id+' still confirmed';});
  await btn('Confirm cancellation').click();await status.getByText('Refund request cancelled.').waitFor();
  a.equal(await page.locator('.progress [aria-current=step] strong').textContent(),'Cancelled');
  await assertNoPayout();
  await frame('cancel-'+pass+'-result','Confirm cancellation','Same-clock previously cancelled request does not block this attempt',s=>{a.equal(s.data.requests.find(r=>r.id===id).status,'cancelled');a.equal(s.virtual_now,base.snapshot.virtual_now);return id+' cancelled, clock unchanged';});
  await btn('Back').click();await btn('Prepare refund preview').waitFor();
 }
 await reset();
 await open('#10422');await btn('Review preview').click();await btn('Confirm refund request').click();
 await status.getByText('Refund request submitted.').waitFor();
 await forward('browser-after-confirm');await btn('Refresh status').click();await visible('Confirmed');
 await assertAmount();
 await frame('confirmed-after-cutoff','Advance past deadline after confirmation, then refresh','Request remains confirmed',s=>{a.equal(s.data.requests.find(r=>r.id==='request-1').status,'confirmed');return 'request-1 confirmed after deadline';});
 await btn('Cancel request…').click();await btn('Confirm cancellation').click();await status.getByText('Refund request cancelled.').waitFor();
 await assertNoPayout();
 a.equal((await snap()).snapshot.data.requests.find(r=>r.id==='request-1').status,'cancelled');
 await open('#10426');await visible('Request already dispatched');await btn('View request 1 · dispatched').click();await visible('Dispatched requests cannot be cancelled.');
 a.equal(await btn('Cancel request…').count(),0);
 await assertAmount();
 await frame('dispatched','Open dispatched request','Status stays dispatched; no cancellation button',s=>{a.equal(s.data.requests.find(r=>r.id==='request-4').status,'dispatched');return 'request-4 dispatched';});
 await reset();await open('#10422');await btn('Review preview').click();await btn('Confirm refund request').waitFor();
 const other=new Client(p.app,'agent',h.run,h.stateDir,'other-browser-session',{registry:p.registry});
 try {
  await other.initialize();
  const prior=await snap(),confirmed=await other.call(p.app+'.confirm_request',{refund_request_id:'request-1',expected_version:prior.version,request_id:'second-tab-confirm'});
  a.equal(confirmed.status,'committed');a.equal(confirmed.request.submitted_at,prior.snapshot.virtual_now);
  await btn('Confirm refund request').click();await visible('This request has changed. Refresh to see the latest status.');
  await btn('Refresh status').click();await page.getByRole('heading',{name:'Request status',exact:true}).waitFor();
  await visible('Submitted');a.equal(await btn('Confirm refund request').count(),0);a.equal(await btn('Cancel request…').count(),1);
  await frame('stale-confirmed-refresh','Second session confirms; stale first session refreshes','Heading changes to Request status, submitted time and cancellation are shown',s=>{a.equal(s.data.requests.find(x=>x.id==='request-1').status,'confirmed');return 'request-1 confirmed once; first session is on Request status';});
 } finally { await other.close(); }
 await reset();await open('#10421');await btn('Prepare refund preview').waitFor();
 const localized=await b.newPage({viewport,locale:'fr-FR',timezoneId:'Asia/Shanghai'});
 try {
  const session=await page.context().cookies();
  await localized.context().addCookies(session);
  await localized.goto(new URL(h.accessUrl).origin);
  const f=localized.getByLabel('Order number');await f.fill('# 10421');await f.press('Enter');
  await localized.getByRole('heading',{name:'Items in your order'}).waitFor();
  a.equal(await localized.locator('.amount').innerText(),new Intl.NumberFormat('en',{style:'currency',currency:'EUR',currencyDisplay:'narrowSymbol'}).format(22));
 } finally {await localized.close();}
 const chinese=await b.newPage({viewport,locale:'zh-CN',timezoneId:'America/Los_Angeles'});
 try {
  await chinese.context().addCookies(await page.context().cookies());
  await chinese.goto(new URL(h.accessUrl).origin);
  const f=chinese.getByLabel('Order number');await f.fill('#10421');await f.press('Enter');
  const row=chinese.locator('.metadata-line').filter({hasText:'Ordered'});await row.waitFor();
  const t=await row.locator('strong').innerText();a.match(t,/^Dec 14, 2025 · 1:00 AM (PST|GMT-8)$/);
 } finally {await chinese.close();}
 await frame('reset','Reset through independent Infra, then look up again','Baseline and clock restored',noWrite);
 const full=require('../evaluation/seed.json'),dataset=require('../evaluation/dataset.json'),old=await snap();
 const staged=await i.call('env.load_seed',{expected_version:old.version,request_id:'visual-history',data:full,virtual_now:'2026-12-31T23:59:59Z',bundle:{...old.snapshot.resources.bundle,dataset}});
 a.equal(staged.status,'ready');
 for(const ord of full.orders){
  await open('#'+ord.order_number);
  const photo=page.getByRole('img',{name:ord.item_name,exact:true});await photo.waitFor();
  a.ok(await photo.evaluate(async n=>{await n.decode();return n.naturalWidth>=100;}));
  if(ord.exclusion_reason==='sale_item'){
   await visible('Sale item');await visible('Listed unit price');await visible('Sale items are excluded from refunds.');
   a.equal(await btn('Prepare refund preview').count(),0);
   if(ord.order_number==='20003')await frame('historical-sale-exclusion','Open #20003','Sale note and listed versus paid unit price',()=>ord.unit_minor+' paid; list '+ord.listing_unit_minor);
  }
  const dispatched=full.requests.find(q=>q.order_id===ord.id&&q.status==='dispatched');
  if(dispatched){
   const region=page.getByRole('region',{name:'Refund summary'});
   await region.getByText('Refund dispatched',{exact:true}).waitFor();
   await region.getByText('Refund goes to',{exact:true}).waitFor();
   a.doesNotMatch(await region.innerText(),/No refund is available/);
   a.doesNotMatch(await page.getByRole('region',{name:'Order summary'}).innerText(),/look up another order|window for this item has closed/);
   if(ord.order_number==='20002')await frame('historical-dispatched-order','Open #20002','Order summary shows dispatched refund instead of expiry guidance',business=>business.data.requests.find(q=>q.id===dispatched.id).resolved_at);
  }
 }
 const unpaid=full.requests.filter(x=>['rejected','cancelled'].includes(x.status));
 a.ok(unpaid.some(q=>q.order_id==='history-50'&&q.attempt===1&&q.status==='rejected'));
 a.ok(unpaid.some(q=>q.order_id==='history-27'&&q.attempt===1&&q.status==='cancelled'));
 for(const request of unpaid){
  const order=full.orders.find(x=>x.id===request.order_id);
  await open('#'+order.order_number);await btn('View request '+request.attempt+' · '+request.status).click();
  const label=request.status==='rejected'?'Rejected':'Cancelled';
  await page.locator('.progress [aria-current=step]').getByText(label,{exact:true}).waitFor();
  await assertNoPayout();
  if(order.order_number==='20027'){await page.reload();await assertNoPayout();}
  await frame('historical-'+request.status+'-'+order.order_number,'Open #'+order.order_number+', request '+request.attempt,
   label+' progress step and time; no refund issued, payout amount, destination or cancellation action',s=>{
    const row=s.data.requests.find(x=>x.id===request.id);a.deepEqual(row,request);
    return row.status+' at '+row.resolved_at+'; No refund was issued. No payout amount or destination labels.';
   });
 }
 // Reproduce the GUI-to-MCP cancellation against the December 11 evaluation projection.
 const {data,virtual_now,dataset:projected}=require('../evaluation/recount.cjs').profileAt('2026-12-11T09:00:00Z');
 const before=await snap();
 a.equal((await i.call('env.load_seed',{expected_version:before.version,request_id:'cross-channel',data,virtual_now,
  bundle:{...before.snapshot.resources.bundle,dataset:projected}})).status,'ready');
 // A browser preference must not translate just the dates and prices of the English storefront.
 for(const locale of ['zh-CN','de-DE']){
  const tab=await b.newPage({viewport,locale,timezoneId:'Asia/Shanghai'});
  try{
   await tab.context().addCookies(await page.context().cookies());
   await tab.goto(h.url);
   const input=tab.getByLabel('Order number');await input.fill('#20053');await input.press('Enter');
   await tab.getByRole('button',{name:'Prepare refund preview'}).waitFor();
   a.equal(await tab.locator('html').getAttribute('lang'),'en');
   a.equal(await tab.getByRole('region',{name:'Refund request details',exact:true}).count(),1);
   const ordered=await tab.locator('.metadata-line').filter({hasText:'Ordered'}).locator('strong').innerText();
   a.match(ordered,/^Nov 29, 2026 · 2:24 PM (GMT\+8|CST)$/);
   a.equal(await tab.locator('.amount').innerText(),'€30.50');
   a.doesNotMatch(await tab.locator('#app').innerText(),/workspace|[年月日]/i);
   if(out)await tab.screenshot({path:path.join(out,'order-20053-'+locale+'.png'),fullPage:true});
   console.log(locale+' #20053: '+ordered+'; €30.50; Refund request details');
  }finally{await tab.close();}
 }
 await open('#20053');await btn('Prepare refund preview').click();await btn('Confirm refund request').waitFor();
 const agent=new Client(p.app,'agent',h.run,h.stateDir,'status-check',{registry:p.registry});
 try{
  await agent.initialize();
  const ref={refund_request_id:'RR-1'};
  const read=()=>agent.call(p.app+'.read_request',ref);
  const draft=await read();a.equal(draft.request.order_id,'history-53');a.equal(draft.request.status,'draft');
  await btn('Confirm refund request').click();await status.getByText('Refund request submitted.').waitFor();
  const confirmed=await read();a.equal(confirmed.request.status,'confirmed');
  await assertAmount();a.equal(await page.locator('.amount').innerText(),'€30.50');
  await frame('projection-confirmed','Submit #20053 from the browser','Confirmed request with refund total and destination',s=>{
   a.deepEqual(s.data.requests.find(x=>x.id===ref.refund_request_id),confirmed.request);return 'RR-1 confirmed; €30.50 shown';
  });
  a.equal((await i.call('env.advance_time',{expected_version:(await snap()).version,request_id:'post-deadline-20053',virtual_now:'2027-01-04T12:00:00Z'})).status,'committed');
  await page.goto(h.url+'/#page=order&order=history-53');
  await visible('Refund requested');await assertAmount();
  a.equal(await page.locator('.amount').innerText(),'€30.50');
  a.doesNotMatch(await page.locator('#app').innerText(),/No refund is available|window for this item has closed/);
  await btn('View request 1 · confirmed').click();
  const pending=await read();
  a.equal(pending.request.status,'confirmed');
  const cancelled=await agent.call(p.app+'.cancel_request',{...ref,expected_version:pending.version,request_id:'mcp-cancel-20053'});
  a.equal(cancelled.status,'committed');a.equal(cancelled.request.status,'cancelled');
  await btn('Refresh status').click();await assertNoPayout();
  await page.locator('.progress [aria-current=step]').getByText('Cancelled',{exact:true}).waitFor();
  await frame('projection-cancelled','Cancel #20053 via MCP, then refresh in the browser','Cancelled with neither refund total nor destination',s=>{
   a.deepEqual(s.data.requests.find(x=>x.id===ref.refund_request_id),cancelled.request);return 'RR-1 cancelled; No refund was issued.';
  });
  await page.reload();await assertNoPayout();a.deepEqual((await read()).request,cancelled.request);
 }finally{await agent.close();}
 a.deepEqual(errors,[]);
 if(out)fs.writeFileSync(path.join(out,'sequence.json'),JSON.stringify({chromium:b.version(),viewport,timezone:'Asia/Shanghai',run,steps},null,2)+'\n');
 console.log('PASS: actual Chromium and independent Infra checks for lookup, malformed/missing order, two same-clock discards and cancellations, stale expiry, confirmed-after-deadline, dispatch cutoff and reset/replay at '+viewport.width+'×'+viewport.height+'; responsive geometry, text/contrast, focus, page state and page-language currency asserted.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled([b?.close(),i?.close()]);await h?.close();p?.cleanup();});
