'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const {at,withBundle}=require('../evaluation/build.cjs');
const end='2026-02-01T00:00:00Z',end2='2026-03-01T00:00:00Z';
const viewport={width:1280,height:900},mobileViewport={width:390,height:844};
const out=process.env.PALE_SCREENSHOTS;
const factsJS=process.env.PALE_LAYOUT_JS?fs.readFileSync(process.env.PALE_LAYOUT_JS,'utf8'):null;
const expect=(r,s='ok')=>{a.equal(r.status,s,JSON.stringify(r));return r;};
let p,h,i,agent,b;
async function main(){
 p=prepare(path.join(__dirname,'..'));
 h=await start({app:p.app,registry:p.registry,run:'subscription-browser',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'browser-verifier',{registry:p.registry});
 agent=new Client(p.app,'agent',h.run,h.stateDir,'independent-agent',{registry:p.registry});
 await Promise.all([i.initialize(),agent.initialize()]);
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:true});
 const ctx=await b.newContext({viewport,timezoneId:'America/Los_Angeles'}),page=await ctx.newPage(),errors=[],trace=[],facts={};
 const observe=p=>{p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push(r.method()+' '+new URL(r.url()).pathname+' '+r.failure()?.errorText);});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
 };
 observe(page);
 const button=(label,p=page)=>p.getByRole('button',{name:label,exact:true});
 const nav=async(label,p=page)=>{
  const link=p.getByRole('link',{name:'Profile, account overview',exact:true});
  await link.click();
  await p.getByRole('heading',{name:'Your plan',exact:true}).waitFor();
  if(label==='Account overview')return;
  const row={'Payment and order history':'View order history','Subscription activity':'View subscription activity','Saved favourites':'View saved favourites'}[label]||label;
  await p.getByRole('button',{name:row,exact:true}).click();
 };
 const heading=(label,p=page)=>p.getByRole('heading',{name:label,exact:true}).waitFor();
 const text=(label,p=page)=>p.getByText(label,{exact:true}).waitFor();
 const snap=async()=>expect(await i.call('env.snapshot'));
 const reset=async()=>expect(await i.call('env.reset',{expected_version:(await snap()).version}),'ready');
 const forward=async(id,virtual_now)=>expect(await i.call('env.advance_time',{expected_version:(await snap()).version,request_id:id,virtual_now}),'committed');
 const noOfferOrNull=async(p=page)=>{
  a.equal(await p.getByRole('region',{name:'Premium Individual offer'}).count(),0);
  a.deepEqual(await p.locator('.se-main').evaluate(n=>[...n.childNodes].filter(c=>c.nodeType===Node.TEXT_NODE&&c.textContent.trim()).map(c=>c.textContent)),[]);
 };
 const account=async(p=page)=>{await nav('Account overview',p);await heading('Your plan',p);await noOfferOrNull(p);};
 const manage=async(p=page)=>{await nav('Manage subscription',p);await heading('Subscription options',p);};
 const buy=async(p=page)=>{await button('Cancel subscription',p).click();await heading('Compare your benefits',p);await button('Continue',p).click();await heading('Help us improve',p);await button('Continue',p).click();await heading('What happens next',p);};
 const cancel=async(p=page)=>{await buy(p);await button('Confirm cancellation',p).click();await heading('Your plan will change to Free',p);};
 const abandon=async(p=page,label='Keep current plan')=>{await button(label,p).click();await text('Your plan was not changed.',p);};
 const write=(n,args,version,id)=>agent.call('subscription-exit.'+n,{...args,expected_version:version,request_id:id});
 const business=s=>[s.snapshot.data,s.snapshot.receipts,s.version];
 const cap=async(id,expected,p=page)=>{
  const s=await snap();
  const visible=await p.locator('main').innerText();
  a.equal(await p.locator('.se-nav').count(),0);
  a.equal(await p.locator('#app').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(18, 18, 18)');
  a.doesNotMatch(visible,/\b(?:demonstration|simulated|synthetic|sandbox)\b/i);
  a.doesNotMatch(visible,/(?:SE-[PR]\d+|entitlement|billing boundary|simulated date|preview prepared|synthetic listener)/i);
  trace.push({id,expected,observed:visible,viewport:p.viewportSize(),clock:s.snapshot.virtual_now,
   version:s.version,status:s.snapshot.data.status,phase:s.snapshot.data.phase,
   drafts:s.snapshot.data.previews.map(r=>[r.id,r.status]),receipts:s.snapshot.data.action_receipts.map(r=>[r.id,r.action,r.effective_at]),
   saved:s.snapshot.data.saved.map(r=>r.id)});
  if(out){
   fs.mkdirSync(out,{recursive:true});await p.screenshot({path:path.join(out,id+'.png'),fullPage:true});
   if(factsJS&&[viewport.width,1363].includes(p.viewportSize().width)){
    await p.evaluate('document.fonts.ready');
    facts[id]=await p.evaluate('('+factsJS+')()');
    facts[id].url='/'+new URL(p.url()).hash.replace(/&(?:ref|epoch|view)=[^&]+/g,'');
    facts[id].shot='implementation/'+id+'.png';
    facts[id].expected_state=expected;
   }
  }
 };
 const initial=(await snap()).snapshot;
 await page.goto(h.accessUrl);await heading('Your plan');await noOfferOrNull();
 await page.reload();await heading('Your plan');await noOfferOrNull();
 const icon=page.locator('link[rel="icon"]');
 a.equal(await icon.getAttribute('href'),'/favicon.svg');
 const favicon=await page.request.get(new URL('/favicon.svg',page.url()).href);
 a.equal(favicon.status(),200);a.match(favicon.headers()['content-type'],/^image\/svg\+xml/);
 a.ok(await icon.evaluate(async link=>{const image=new Image();image.src=link.href;await image.decode();return image.naturalWidth>0;}));
 console.log('Web Host: /favicon.svg returned 200 image/svg+xml and decoded in Chromium.');
 a.equal(await page.getByLabel('Account ID').count(),0);
 a.equal(await page.locator('.se-primary-card').evaluate(el=>getComputedStyle(el).borderTopWidth),'6px');
 await text('USD 12.99 on 1 February 2026');
 await cap('01-account-overview','Trusted account name; real CSS layout; plan tier, amount and date, payment-method status, navigation and distinct management entry.');
 for(const [label,marker] of [['View order history','Order history'],['View subscription activity','Subscription history'],['View saved favourites','Your favourites']]){
  await button(label).click();await heading(marker);await account();
 }
 await page.getByRole('button',{name:'Manage subscription',exact:true}).click();await heading('Subscription options');await account();
 await nav('Payment and order history');await heading('Order history');a.equal(await page.getByText('Subscription renewed',{exact:true}).count(),12);await text('1 January 2026');
 await nav('Account security');await heading('Sign-in and security');
 await page.reload();await heading('Sign-in and security');
 await page.goBack();await heading('Your plan');
 await page.goForward();await heading('Sign-in and security');
 const detached=await ctx.newPage();observe(detached);
 await detached.goto(page.url());await heading('Sign-in and security',detached);await detached.close();
 await manage();await cap('02-manage-paid','Paid management shows a cancellation action, next bill and current plan.');
 await button('Cancel subscription').click();await heading('Compare your benefits');
 a.equal((await snap()).snapshot.data.action_receipts.length,0);
 await text('1. Plan benefits');
 a.equal(await page.locator('[aria-current=step]').textContent(),'1. Plan benefits');
 const beforeFaq=await snap();await page.getByText('Will I lose my saved favourites?',{exact:true}).click();
 await text('Your favourites remain in your library.');a.deepEqual(business(await snap()),business(beforeFaq));
 await cap('03-cancel-benefits','First step compares paid and Free; drafting does not confirm any change.');
 await button('Continue').click();await heading('Help us improve');
 for(const reason of ['I do not listen often','I use another service','Another reason','The price']){
  await page.getByLabel(reason,{exact:true}).check();
  a.equal(await page.getByLabel(reason,{exact:true}).isChecked(),true);
 }
 a.equal(await page.locator('[aria-current=step]').textContent(),'2. Optional feedback');
 await heading('Review before making a change');
 await cap('04-cancel-reason','Optional reason is UI-only; no subscription decision is committed.');
 await page.reload();await heading('Help us improve');
 a.equal(await page.getByLabel('The price',{exact:true}).isChecked(),true);
 const reasonUrl=page.url();
 await button('Back').click();await heading('Compare your benefits');
 await page.goBack();await heading('Subscription options');
 a.equal(await button('Cancel subscription').count(),0);await button('Resume last unfinished change').waitFor();
 await page.goForward();await heading('Compare your benefits');
 await page.goForward();await heading('Help us improve');a.equal(page.url(),reasonUrl);
 await button('Continue').click();await heading('What happens next');
 a.equal(await page.locator('[aria-current=step]').textContent(),'3. Final review');
 await text('No further paid renewal');
 const beforeReviewBack=await snap();
 await button('Back').click();await heading('Help us improve');a.equal(await page.getByLabel('The price',{exact:true}).isChecked(),true);
 await page.goBack();await heading('Compare your benefits');
 await page.goForward();await heading('Help us improve');
 await button('Continue').click();await heading('What happens next');a.deepEqual(business(await snap()),business(beforeReviewBack));
 const confirmUrl=page.url();a.doesNotMatch(confirmUrl, /SE-[PR]\d|ref=|epoch=/);
 const reviewTab=await ctx.newPage();observe(reviewTab);
 await reviewTab.goto(confirmUrl);await heading('What happens next',reviewTab);
 await button('Back',reviewTab).click();await heading('Help us improve',reviewTab);
 await button('Back',reviewTab).click();await heading('Compare your benefits',reviewTab);await reviewTab.close();
 a.equal((await snap()).snapshot.data.action_receipts.length,0);
 await cap('05-cancel-confirm','Final confirmation describes the effective date before a write.');
 await abandon();await buy();await abandon();
 let s=await snap();a.deepEqual(s.snapshot.data.previews.map(r=>r.status),['abandoned','abandoned']);a.equal(s.snapshot.data.action_receipts.length,0);a.equal(s.snapshot.data.status,'paid_active');
 await cap('06-kept-plan','Two same-time abandoned changes restore Manage with no new receipt and unchanged plan.');
 await cancel();s=await snap();a.equal(s.snapshot.data.status,'cancellation_scheduled');a.equal(s.snapshot.data.action_receipts[0].action,'cancel');
 await cap('07-cancel-result','Dedicated result says plan changes to Free on the effective UTC date; Core persisted one receipt.');
 const receipt=expect(await agent.call('subscription-exit.read_receipt',{receipt_id:s.snapshot.data.action_receipts[0].id})).receipt;
 a.equal(receipt.action,'cancel');a.equal(receipt.effective_at,end);
 const receiptUrl=page.url();a.doesNotMatch(receiptUrl, /SE-[PR]\d|ref=|epoch=/);await text('Next renewal after cancellation');await page.reload();await heading('Your plan will change to Free');a.equal(page.url(),receiptUrl);
 const receiptTab=await ctx.newPage();observe(receiptTab);await receiptTab.goto(receiptUrl);await heading('Your plan will change to Free',receiptTab);await receiptTab.close();
 await page.goBack();await heading('This change cannot continue');
 await page.goForward();await heading('Your plan will change to Free');
 a.equal((await snap()).snapshot.data.action_receipts.length,1);
 await button('View subscription activity').click();await heading('Subscription history');
 await page.goBack();await heading('Your plan will change to Free');
 await button('Back to account').click();await heading('Your plan');await text('Ending at the next billing date');await noOfferOrNull();
 await page.reload();await text('Ending at the next billing date');await noOfferOrNull();
 await nav('Subscription activity');await heading('Subscription history');
 const activity=page.getByRole('region',{name:'Account details'});
 a.equal(await activity.getByRole('table').count(),1);
 a.equal(await activity.getByText('Cancellation scheduled',{exact:true}).count(),1);
 await text('Paid access until 1 February 2026');
 await cap('08-activity-after-reload','One chronological timeline includes the persisted decision and its effective date exactly once after reload.');
 await manage();await button('Withdraw cancellation').click();await heading('Keep your subscription');
 await text('Your Individual plan will continue after 1 February 2026 (UTC) at USD 12.99 per month.');
 await cap('09-withdraw-review','Review withdrawal displays retained tier, date and price without charge copy or IDs.');
 const second=await ctx.newPage();observe(second);await second.goto(page.url());await manage(second);
 a.equal(await button('Withdraw cancellation',second).count(),0);
 await button('Resume last unfinished change',second).click();await heading('Keep your subscription',second);
 a.equal((await snap()).snapshot.data.previews.filter(p=>p.action==='revoke'&&p.status==='open').length,1);
 await abandon(second,'Keep cancellation');await second.close();
 await manage();await button('Withdraw cancellation').click();await heading('Keep your subscription');
 await button('Confirm withdrawal').click();await heading('Your plan stays active');
 await cap('10-withdraw-result','Successful browser withdrawal restores paid status and records one withdrawal receipt.');
 await manage();await cancel();
 const preview=expect(await write('prepare_revocation',{},(await snap()).version,'reset-withdraw-draft'),'committed');
 expect(await write('confirm',{preview_id:preview.preview.id},preview.version,'reset-withdraw-confirm'),'committed');
 await account();await text('Active');
 await page.goto(new URL('#page=nonsense',page.url()).href);await text('Page not found. Here is your account overview.');a.equal(new URL(page.url()).hash,'#page=account');
 await page.reload();await heading('Your plan');
 await cap('11-independent-update','A separate Agent MCP changes the plan; reopening Account reads that persisted change.');
 await forward('renew-first',end);await manage();await text('Your current billing period ends 1 March 2026.');
 await cancel();s=await snap();a.equal(s.snapshot.data.phase,1);a.equal(s.snapshot.data.action_receipts.at(-1).effective_at,end2);
 await cap('12-renewed-period-cancel','New cancellation after initial renewal ends access at the renewed period boundary.');
 await forward('renewed-end',end2);await manage();await text('There is no paid plan to cancel.');
 await cap('13-free-at-boundary','At exact renewed boundary Free has no paid action or next bill.');
 await account();await heading('Echo Arbor Free');await page.reload();await heading('Echo Arbor Free');await noOfferOrNull();
 a.equal(await page.locator('.se-pill').textContent(),'Free');
 await cap('13b-free-account-overview','The authenticated fixture shows the Free plan card, no upcoming bill and the management entry.');
 for(let trial=0;trial<2;trial++){
  await reset();await manage();await cancel();
  await forward('right-before-end','2026-01-31T23:59:59Z');await manage();
  await button('Withdraw cancellation').click();await heading('Keep your subscription');
  await forward('at-end',end);const before=await snap();await button('Confirm withdrawal').click();
  await text('Your account changed while you were reviewing. Check the current plan below before continuing.');
  await text('There is no paid plan to cancel.');a.equal(await button('Confirm withdrawal').count(),0);
  a.deepEqual(business(await snap()),business(before));
  if(!trial)await cap('14-stale-denied','Stale withdrawal at the exact end returns to the current Free plan automatically without any additional mutation or receipt.');
  await manage();await text('There is no paid plan to cancel.');
 }
 let row=at('listener-cohort-1','2025-01-01T00:00:00.000Z');
 expect(await i.call('env.load_seed',withBundle(row,await snap(),'empty-favourites')),'ready');
 await nav('Saved favourites');await heading('Your favourites');await text('No favourites saved yet.');
 await cap('15-empty-favourites','At the initial subscription instant no favourites exist. The page renders its empty state.');
 row=at('listener-cohort-8','2025-08-20T12:00:00.000Z');
 expect(await i.call('env.load_seed',withBundle(row,await snap(),'student-history')),'ready');
 await nav('Payment and order history');await heading('Order history');a.ok(await page.getByText('USD 5.99',{exact:true}).count()>1);
 await cap('16-student-billing','Student account shows different plan price and its prior dated billing amounts in order history.');
 await nav('Saved favourites');await heading('Your favourites');const rows=await page.locator('tbody tr td:first-child strong').allTextContents();
 const sorted=[...row.seed.saved].sort((a,b)=>Date.parse(b.saved_at)-Date.parse(a.saved_at));
 a.deepEqual(rows.map(r=>r.trim()),sorted.map(r=>r.title));
 a.equal(await page.locator('canvas,.se-cover').count(),0);
 await cap('17-sorted-favourites','Favourites are sorted newest first and show their UTC date in a table.');
 const mc=await b.newContext({viewport:mobileViewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,timezoneId:'Asia/Shanghai'}),mp=await mc.newPage();observe(mp);
 // A fresh access link provisions the Web Host cookie for the separate mobile context.
 await mp.goto(h.accessUrl);await heading('Your plan',mp);await noOfferOrNull(mp);
 await mp.reload();await heading('Your plan',mp);await noOfferOrNull(mp);
 a.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await cap('18-mobile-account','390-pixel viewport displays the plan, named account and ordered sections without horizontal scroll.',mp);
 await manage(mp);await buy(mp);a.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await cap('19-mobile-cancel-confirm','Mobile cancellation has readable dates, fitted confirmation controls and no horizontal overflow.',mp);
 await abandon(mp);
 await reset();const restored=await snap();await page.goto(receiptUrl);await heading('This confirmation is unavailable');
 a.deepEqual(business(await snap()),business(restored));
 await page.goto(confirmUrl);await heading('This change cannot continue');
 a.equal(await button('Confirm cancellation').count(),0);
 a.equal(await button('Keep current plan').count(),0);
 await button('Reload plan').click();await heading('Subscription options');
 a.deepEqual(business(await snap()),business(restored));
 // Independently exercise direct access and reload for every account navigation target.
 for(const [label,marker] of [['Account overview','Your plan'],['Manage subscription','Subscription options'],
  ['Payment and order history','Order history'],['Account security','Sign-in and security'],['Subscription activity','Subscription history'],['Saved favourites','Your favourites']]){
  await nav(label);await heading(marker);
  const deep=page.url();await page.reload();await heading(marker);
  const fresh=await ctx.newPage();observe(fresh);await fresh.goto(deep);await heading(marker,fresh);await fresh.close();
  if(label==='Account security')await cap('20-security','Direct, reload and navigation retain the read-only account security view with an explicit scope boundary.');
 }
 a.deepEqual(business(await snap()),business(restored));
 const liveCtx=await b.newContext({viewport:{width:1363,height:936},timezoneId:'UTC'});
 const freePage=await liveCtx.newPage();observe(freePage);
 const cleanFree={...restored.snapshot.data,status:'free',phase:0,ended_at:null,
  history:[],saved:[],previews:[],action_receipts:[],decision_revision:0};
 expect(await i.call('env.load_seed',{expected_version:restored.version,data:cleanFree,
   bundle:withBundle({seed:cleanFree,binding:restored.snapshot.binding,virtual_now:restored.snapshot.virtual_now},restored,"free-no-billing").bundle,policies:restored.snapshot.policies,request_id:'free-no-billing'}),'ready');
 await freePage.goto(h.accessUrl);await heading('Echo Arbor Free',freePage);
 a.equal(await freePage.locator('.se-pill').textContent(),'Free');
 await text('No upcoming bill',freePage);a.equal(await button('Cancel subscription',freePage).count(),0);
 const exactFree=expect(await agent.call('subscription-exit.read_status',{}));
 a.equal(exactFree.entitlement.access,'free');a.equal(exactFree.entitlement.effective_end,null);
 a.deepEqual(exactFree.history,[]);a.deepEqual(exactFree.receipts,[]);a.deepEqual(exactFree.entitlement.saved,[]);
 const beforePayment=await snap();
 const offer=freePage.getByRole('region',{name:'Premium Individual offer'});
 await offer.waitFor();
 a.ok(await offer.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth===144&&img.naturalHeight===144}));
 a.ok(await offer.evaluate(n=>n.getBoundingClientRect().bottom<=document.querySelector('.se-primary-card').getBoundingClientRect().top));
 await button('Try 3 months for $0',freePage).click();await heading('Monthly plans',freePage);
 await text('New subscriptions are not available here.',freePage);
 a.deepEqual(business(await snap()),business(beforePayment));
 await freePage.goBack();await heading('Echo Arbor Free',freePage);
 await offer.waitFor();
 await freePage.setViewportSize(mobileViewport);
 a.equal(await freePage.evaluate(()=>document.documentElement.scrollWidth),mobileViewport.width);
 a.ok(await offer.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth===144}));
 await cap('21a-free-offer-mobile','Offer card and illustration fit the mobile viewport without horizontal overflow.',freePage);
 await freePage.setViewportSize({width:1363,height:936});
 await freePage.reload();await offer.waitFor();await heading('Echo Arbor Free',freePage);
 a.deepEqual(business(await snap()),business(beforePayment));
 await cap('21-free-overview-no-billing','Current signed-in Free tier before ever subscribing: no paid plan, no upcoming bill, no past receipts.',freePage);
 for(const [label,marker] of [['Manage subscription','Subscription options'],['View subscription activity','Subscription history'],
  ['View saved favourites','Your favourites'],['Account security','Sign-in and security']]){
  await button(label,freePage).click();await heading(marker,freePage);
  if(label==='Manage subscription'){
   await text('There is no paid plan to cancel.',freePage);
   a.equal(await button('Cancel subscription',freePage).count(),0);
   const planUrl=freePage.url();
   await cap('23-free-manage-no-billing','Read-only subscription management in a Free account with no past subscription or upcoming bill.',freePage);
   await freePage.reload();await text('There is no paid plan to cancel.',freePage);a.equal(freePage.url(),planUrl);
   await button('Back to account',freePage).click();await heading('Echo Arbor Free',freePage);
   continue;
  }
  await freePage.goBack();await heading('Echo Arbor Free',freePage);
 }

 await button('View order history',freePage).click();await heading('Payment history',freePage);await heading('No payments found',freePage);await text('You have no payments or refunds from the past two years.',freePage);
 a.equal(await freePage.locator('tbody tr').count(),0);
 const emptyUrl=freePage.url();
 await freePage.reload();await text('No payments found',freePage);
 await freePage.goBack();await heading('Echo Arbor Free',freePage);
 await freePage.goForward();await text('No payments found',freePage);a.equal(freePage.url(),emptyUrl);
 const directBilling=await liveCtx.newPage();observe(directBilling);
 await directBilling.goto(emptyUrl);await heading('Payment history',directBilling);await heading('No payments found',directBilling);
 await directBilling.close();
 await cap('22-free-empty-payment-history','Signed-in Free account, no payments; read-only direct/reload/back/forward retain the empty history.',freePage);
 await button('View plans',freePage).click();await heading('Monthly plans',freePage);
 await heading('Compare your benefits',freePage);await text('Free with ads',freePage);
 await text('Your current plan: Echo Arbor Free.',freePage);
 await freePage.goBack();await heading('Payment history',freePage);
 await button('Back to account',freePage).click();await heading('Echo Arbor Free',freePage);
 a.deepEqual(business(await snap()),business(beforePayment));
 await liveCtx.close();
 const review=await require('./review-browser.cjs')({browser:b,host:h,infra:i,agent,snap,initial,observe,expect,business,out});
 a.deepEqual(errors,[]);
 if(out)fs.writeFileSync(path.join(out,'review-trace.json'),JSON.stringify(review,null,2)+'\n');
 if(out)fs.writeFileSync(path.join(out,'browser-trace.json'),JSON.stringify({runtime:rt.split('/').slice(-1)[0],
   browser:b.version(),desktop:viewport,mobile:mobileViewport,browserZones:['America/Los_Angeles','Asia/Shanghai'],displayZone:'UTC',run:h.run,trace},null,2)+'\n');
 if(out&&factsJS)fs.writeFileSync(path.join(out,'layout-facts.json'),JSON.stringify(facts,null,2)+'\n');
 console.log('PASS: '+b.version()+' desktop and mobile, '+trace.length+' full-page frames; ordered workflows, route reload/back/forward/direct links, no duplicate commits, stale-link denial across Core epochs, and independent MCP reads.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled([b?.close(),i?.close(),agent?.close()]);await h?.close();p?.cleanup();});
