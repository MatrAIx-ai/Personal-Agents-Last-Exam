'use strict';
// Regression cases for the December 14–15 interaction reviews. Driven by browser.cjs
// on the real Web Host; only the reply to a committed write is fault-injected.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {at,withBundle}=require('../evaluation/build.cjs');
const {accounts}=require('../evaluation/accounts-v1.json');
const stale='Your account changed while you were reviewing. Check the current plan below before continuing.';
const resume='Resume last unfinished change';
module.exports=async function review({browser,host,infra,agent,snap,initial,observe,expect,business,out}){
 const proof=[];
 const status=async()=>expect(await agent.call('subscription-exit.read_status',{}));
 const load=async(seed,request_id,policies=initial.policies)=>{
  const {data,binding,resources,virtual_now}=initial;
  const prev=await snap();
  const args=seed?withBundle(seed,prev,request_id):{expected_version:prev.version,data,binding,bundle:resources.bundle,virtual_now,request_id};
  expect(await infra.call('env.load_seed',{...args,policies}),'ready');
 };
 const advance=async(virtual_now,request_id)=>expect(await infra.call('env.advance_time',{
  expected_version:(await snap()).version,virtual_now,request_id}),'committed');
 const unchanged=async before=>assert.deepEqual(business(await snap()),business(before));
 for(const viewport of [{width:1280,height:900},{width:390,height:640}]){
  const mobile=viewport.width===390, zone=mobile?'Asia/Shanghai':'America/Los_Angeles';
  const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,timezoneId:zone});
  const p=await ctx.newPage(),other=await ctx.newPage();
  observe(p);observe(other);
  const id=label=>'review-'+viewport.width+'-'+label;
  const button=(name,tab=p)=>tab.getByRole('button',{name,exact:true});
  const heading=(name,tab=p)=>tab.getByRole('heading',{name,exact:true}).waitFor();
  const text=(value,tab=p)=>tab.getByText(value,{exact:true}).waitFor();
  const click=async(name,marker,tab=p)=>{
   await button(name,tab).click();await heading(marker,tab);
  };
  const go=async(route,marker,tab=p)=>{
   await tab.goto(host.url+'/#page='+route);await heading(marker,tab);
  };
  const focused=async(tab=p,restoreAccount=false)=>{
   await tab.locator('h1:focus').waitFor();
   const state=await tab.evaluate(()=>({h1:document.activeElement.textContent,top:window.scrollY,
    width:document.documentElement.scrollWidth,viewport:window.innerWidth,
    savedTop:Math.min(history.state?.seScroll||0,Math.max(0,document.documentElement.scrollHeight-innerHeight))}));
   assert.equal(state.top,restoreAccount?state.savedTop:0);assert.ok(state.width<=state.viewport);
   return state.h1;
  };
  const capture=async(label,extra={})=>{
   const s=await status(),title=await focused();
   const visual=await p.locator('main').innerText();
   assert.doesNotMatch(visual,/SE-[PR]\d|expected_version|request_id|synthetic|simulated|sandbox|demonstration/i);
   proof.push({viewport,check:label,title,version:s.version,now:s.virtual_now,
    status:s.entitlement.entitlement,open:s.open_previews.length,decisions:s.receipts.map(r=>r.action),...extra});
   if(out){
    const dir=path.join(out,'review');fs.mkdirSync(dir,{recursive:true});
    await p.screenshot({path:path.join(dir,id(label)+'.png'),fullPage:true});
   }
  };
  await load(null,id('default'));
  await p.goto(host.accessUrl);await heading('Your plan');
  const pristine=await snap();
  // Reach Manage with a real Tab and Enter, then visit every account subpage.
  await focused();await p.keyboard.press('Tab');
  assert.ok(await button('Manage subscription').evaluate(b=>document.activeElement===b));
  await p.keyboard.press('Enter');await heading('Subscription options');
  assert.equal(await focused(),'Manage subscription');
  await click('Back to account','Your plan');
  for(const [label,marker] of [['View order history','Order history'],['Account security','Sign-in and security'],
   ['View subscription activity','Subscription history'],['View saved favourites','Your favourites']]){
   await click(label,marker);await focused();
   if(label==='View order history'){
    const rows=await p.locator('tbody tr').allTextContents();
    assert.equal(rows.length,13);
    assert.ok(rows.every(row=>row.includes('11.99')));
    assert.ok(rows[0].startsWith('1 January 2026')&&rows.at(-1).startsWith('1 January 2025'));
    await text('Your monthly rate changes from USD 11.99 to USD 12.99 on 1 February 2026 (UTC).');
    await capture('orders',{rows:rows.length});
   }
   await click('Back to account','Your plan');await focused(p,true);
  }
  for(const [name,title] of [['benefits','Before you cancel'],['reason','Optional feedback'],
   ['confirm','Review your change'],['result','Subscription confirmation']]){
   await go(name,name==='result'?'No confirmation selected':'No change in progress',other);
   assert.equal(await focused(other),title);
   assert.doesNotMatch(await other.locator('main').innerText(),/plan changed|account changed/i);
   assert.equal(await button('Confirm cancellation',other).count(),0);
  }
  await go('nonsense','Your plan',other);
  await text('Page not found. Here is your account overview.',other);
  assert.equal(new URL(other.url()).hash,'#page=account');
  await unchanged(pristine);

  // Public catalogue dates and next-bill dates are independent.
  for(const [cohort,clock,plan,publicPrice,nextPrice,cents,renewal,notice] of [
   [1,'2026-01-14T07:18:00Z','Individual','11.99','11.99',1199,1199,false],
   [8,'2026-01-10T12:00:00Z','Student','5.99','5.99',599,599,false],
   [1,'2026-01-15T00:00:00Z','Individual','12.99','12.99',1299,1299,true],
   [4,'2026-01-20T12:00:00Z','Individual','12.99',null,1299,1299,true],
   [2,'2026-06-01T12:00:00Z','Individual','12.99',null,1299,1299,true]
  ]){
   await load(at('listener-cohort-'+cohort,clock),id('pricing-'+cohort+'-'+clock));
   const core=expect(await agent.call('subscription-exit.read_plan',{}));
   assert.equal(core.plan.name,plan);assert.equal(core.plan.public_minor,cents);
   assert.equal(core.plan.renewal_minor,renewal);assert.equal(core.plan.price_notice_active,notice);
   await p.reload();
   await go('account','Your plan');
   if(nextPrice)assert.equal(await p.locator('.se-data').filter({hasText:'Next bill'}).locator('strong').textContent(),'USD '+nextPrice+' on '+(cohort===8?'6':'1')+' February 2026');
   const fresh=core.entitlement.access==='free'&&!core.entitlement.effective_end;
   await go('billing',fresh?'No payments found':'Order history');
   if(!notice)assert.doesNotMatch(await p.locator('main').innerText(),/your monthly rate changes/i);
   if(fresh)await click('View plans','Monthly plans');else await go('plans','Monthly plans');
   await text('USD '+publicPrice+' per month');
   await capture('pricing-'+cohort+'-'+clock.slice(0,10),{public_minor:cents,renewal_minor:renewal});
  }
  await load(null,id('restore-after-pricing'));
  await go('account','Your plan');

  // Latest review: inspect the actual renewal, subsequent status and late
  // January sign-up in both viewports, with independent public Core reads.
  await advance('2026-02-10T12:00:00Z',id('feb-clock'));
  await p.reload();await heading('Your plan');await text('USD 12.99 on 1 March 2026');
  await capture('next-bill');
  await go('billing','Order history');
  const firstBill=p.locator('tbody tr').first();
  assert.match(await firstBill.innerText(),/1 February 2026[\s\S]*Subscription renewed[\s\S]*12\.99/);
  await capture('renewal-payment');
  await go('activity','Subscription history');
  assert.match(await p.locator('tbody tr').first().innerText(),/1 February 2026[\s\S]*Subscription renewed[\s\S]*12\.99/);
  assert.equal((await status()).history.filter(r=>r.kind==='period_started'&&r.at.startsWith('2026-02-01')&&r.amount_minor===1299).length,1);
  await capture('renewal-activity');
  await advance('2026-03-05T00:00:00Z',id('march-clock'));
  await go('manage','Subscription options');await text('Active · billing details unavailable');await text('Billing date unavailable');
  await text('No subscription change is available.');
  assert.equal(await button('Cancel subscription').count(),0);
  assert.doesNotMatch(await p.locator('main').innerText(),/billing period shown|review or change your subscription/i);
  await capture('billing-unavailable');
  await load(at('listener-cohort-4','2026-02-10T12:00:00Z'),id('late-jan-start'));
  await go('billing','Order history');
  assert.match(await p.locator('tbody tr').first().innerText(),/26 January 2026[\s\S]*Subscription started[\s\S]*12\.99/);
  assert.doesNotMatch(await p.locator('main').innerText(),/your monthly rate changes/i);
  await capture('january-signup');
  await load(at('listener-cohort-4','2026-12-31T12:00:00Z'),id('media-credits'));
  await go('library','Your favourites');
  await p.getByText('Brian Eno · Ambient 1: Music for Airports',{exact:true}).first().waitFor();
  assert.match(await p.locator('tbody tr').filter({hasText:'Song Exploder'}).innerText(),/Podcast · /);
  assert.equal((await status()).entitlement.saved.find(r=>r.title==='2/1').artist,'Brian Eno');
  await capture('saved-credits');
  const incomplete=at('listener-cohort-4','2026-12-31T12:00:00Z');
  for(const [i,fields] of [{title:'Track With No Credits',media_type:'track'},{title:'Album Missing',media_type:'track',artist:'Only Artist'},{title:'Show With No Credits',media_type:'podcast'}].entries()){
   const {id,saved_at}=incomplete.seed.saved[i];incomplete.seed.saved[i]={id,saved_at,...fields};
  }
  await load(incomplete,id('optional-media-credits'));
  await p.reload();await go('library','Your favourites');
  const fav=title=>p.locator('tbody tr').filter({hasText:title});
  await fav('Track With No Credits').waitFor();
  assert.doesNotMatch(await fav('Track With No Credits').locator('td').first().innerText(),/undefined| · /);
  await fav('Album Missing').getByText('Only Artist',{exact:true}).waitFor();
  await fav('Show With No Credits').getByText('Podcast',{exact:true}).waitFor();
  await capture('optional-media-credits');
  await load(null,id('restore-after-new-review'));
  await go('account','Your plan');

  // Record actual Core decisions. For one chosen request at a time, consume
  // the genuine committed reply but deliver an empty response body to the UI.
  const writes=[];let interrupt=null;
  await p.route('**/api/call',async route=>{
   const req=route.request().postDataJSON();
   if(!req.arguments.request_id)return route.continue();
   const response=await route.fetch(),r=await response.json(),op=req.name.split('.').at(-1);
   const truncate=op===interrupt&&r.status==='committed'&&!r.duplicate;
   writes.push({op,args:req.arguments,status:r.status,duplicate:r.duplicate===true,truncate});
   if(truncate){interrupt=null;return route.fulfill({response,body:''});}
   return route.fulfill({response});
  });
  const conflict=async name=>{
   const before=await snap(),count=writes.length;
   // Successive conflicts can render the same notice. Wait for this click's
   // Manage render, not a matching message still visible from the last race.
   const previous=await button(name).elementHandle();
   await button(name).click();await p.waitForFunction(old=>!old.isConnected,previous);
   await text(stale);await heading('Subscription options');
   assert.equal(writes.length,count+1);assert.equal(writes.at(-1).status,'stale_version');
   assert.equal(await p.locator('.se-notice.se-error').textContent(),stale);
   assert.equal(await p.locator('.se-notice').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(73, 46, 53)');
   await unchanged(before);await focused();
   return writes.at(-1).args;
  };
  const lost=async(op,label,marker)=>{
   const before=await snap();interrupt=op;
   await button(label).click();await button('Retry '+label).waitFor();
   const after=await snap(),first=writes.at(-1);
   assert.equal(first.truncate,true);assert.equal(first.status,'committed');
   assert.equal(after.version.revision,before.version.revision+1);
   await click('Retry '+label,marker);
   const replay=writes.at(-1);assert.equal(replay.duplicate,true);
   assert.deepEqual(replay.args,first.args);await unchanged(after);
  };
  const continueToReview=async(tab=p)=>{
   await click('Continue','Help us improve',tab);
   if(mobile){
    await tab.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    assert.ok(await tab.evaluate(()=>scrollY>0));
   }
   await click('Continue','What happens next',tab);
   assert.equal(await focused(tab),'Confirm cancellation');
  };
  // In separate tabs observe exactly the same version, then race each
  // prepare and confirmation. Rejection returns to freshly read Manage.
  await go('manage','Subscription options');await go('manage','Subscription options',other);
  await click('Cancel subscription','Compare your benefits',other);
  const rejected=await conflict('Cancel subscription');
  assert.equal((await status()).open_previews.length,1);
  assert.equal(await button('Cancel subscription').count(),0);
  await capture('stale-prepare',{observed:writes.at(-1).status});
  await click(resume,'Compare your benefits');
  await p.goBack();await heading('Subscription options');
  assert.equal(await button('Cancel subscription').count(),0);
  await click(resume,'Compare your benefits');assert.equal((await status()).open_previews.length,1);
  await continueToReview();
  await click('Back','Help us improve');await p.goBack();await heading('Compare your benefits');
  await click('Continue','Help us improve');await click('Back','Compare your benefits');
  await p.goBack();await heading('Subscription options');await click(resume,'Compare your benefits');
  await continueToReview();
  await continueToReview(other);await click('Confirm cancellation','Your plan will change to Free',other);
  const originalCancellation=other.url();
  await conflict('Confirm cancellation');assert.equal((await status()).receipts.length,1);
  await capture('stale-confirm',{observed:writes.at(-1).status});
  await go('manage','Subscription options',other);
  await click('Withdraw cancellation','Keep your subscription',other);
  await conflict('Withdraw cancellation');
  assert.equal(await button('Withdraw cancellation').count(),0);
  await click(resume,'Keep your subscription');
  await click('Confirm withdrawal','Your plan stays active',other);
  await conflict('Confirm withdrawal');assert.equal((await status()).receipts.length,2);
  const originalWithdrawal=other.url();
  const afterWithdrawal=await snap();
  await other.goto(originalCancellation);await heading('Your plan',other);
  await other.reload();await text('This cancellation was later withdrawn.',other);
  await text('Active',other);await heading('Individual',other);
  assert.doesNotMatch(await other.locator('main').innerText(),/will change to Free|Plan after the change/);
  await unchanged(afterWithdrawal);
  // No page reload after conflicts. A new write has a new id/version;
  // each uncertain reply, in contrast, retries the exact same payload.
  await lost('prepare_cancellation','Cancel subscription','Compare your benefits');
  assert.notEqual(writes.at(-1).args.request_id,rejected.request_id);
  assert.notDeepEqual(writes.at(-1).args.expected_version,rejected.expected_version);
  await continueToReview();await lost('confirm','Confirm cancellation','Your plan will change to Free');
  await go('manage','Subscription options');
  await lost('prepare_revocation','Withdraw cancellation','Keep your subscription');
  await lost('confirm','Confirm withdrawal','Your plan stays active');
  const active=await status();
  assert.equal(active.entitlement.entitlement,'paid_active');
  assert.equal(active.open_previews.length,0);
  assert.deepEqual(active.receipts.map(r=>r.action),['cancel','revoke','cancel','revoke']);
  assert.equal(new Set(active.receipts.map(r=>r.confirmed_at)).size,1);
  await click('View subscription activity','Subscription history');
  assert.equal(await p.getByRole('table').count(),1);
  assert.deepEqual(await p.locator('thead th').allTextContents(),['Date (UTC)','Activity','Details']);
  assert.equal(await p.locator('tbody tr').first().locator('td').last().textContent(),'Renews on 1 February 2026');
  const order=await p.locator('tbody tr td:nth-child(2)').allTextContents();
  assert.equal(order.length,17);
  assert.deepEqual(order.slice(0,4),['Cancellation withdrawn','Cancellation scheduled','Cancellation withdrawn','Cancellation scheduled']);
  await capture('same-time',{order:order.slice(0,4),staleWrites:writes.filter(w=>w.status==='stale_version').map(w=>w.op),
   identicalPayloadReplays:writes.filter(w=>w.duplicate).map(w=>w.op)});

  // View a cancelled receipt after two cycles at one clock time. No read may write.
  const beforeReopen=await snap();
  await p.goto(originalCancellation);await heading('Your plan');
  await p.reload();await text('This cancellation was later withdrawn.');await text('Active');
  await capture('withdrawn-receipt');await unchanged(beforeReopen);
  await click('View subscription activity','Subscription history');

  // Change the revision without closing the draft: no auto-confirm, an
  // explicit click after Resume commits on the fresh version with a new ID.
  await go('manage','Subscription options');await click('Cancel subscription','Compare your benefits');
  await continueToReview();
  await advance('2026-01-15T11:00:00Z',id('tick'));
  const oldConfirm=await conflict('Confirm cancellation');
  assert.equal((await status()).receipts.length,4);
  await click(resume,'Compare your benefits');await continueToReview();
  const live=await snap();
  await click('Confirm cancellation','Your plan will change to Free');
  assert.equal(writes.at(-1).status,'committed');
  assert.deepEqual(writes.at(-1).args.expected_version,live.version);
  assert.notEqual(writes.at(-1).args.request_id,oldConfirm.request_id);
  assert.equal((await status()).receipts.length,5);
  const currentCancellation=p.url(),afterReschedule=await snap();
  await other.goto(originalWithdrawal);await text('A new cancellation was scheduled after this withdrawal.',other);
  await text('Ending at the next billing date',other);
  await other.goto(originalCancellation);await text('This cancellation was later withdrawn.',other);
  await text('Ending at the next billing date',other);
  await unchanged(afterReschedule);
  await click('View subscription activity','Subscription history');
  assert.equal(await p.getByText('Paid access ended',{exact:true}).count(),0);
  await advance('2026-02-01T00:00:00Z',id('expiry'));
  const ended=await snap();
  await p.reload();await heading('Subscription history');await text('Paid access ended');
  assert.equal(await p.locator('tbody tr').first().locator('td').first().textContent(),'1 February 2026');
  assert.equal((await status()).entitlement.access,'free');
  await capture('expiry',{freshConfirmation:true});await unchanged(ended);
  await p.goto(currentCancellation);await heading('Echo Arbor Free');
  await text('Paid access ended on 1 February 2026 (UTC).');
  assert.doesNotMatch(await p.locator('main').innerText(),/will change to Free|Plan after the change/);
  await capture('expired-receipt');await unchanged(ended);

  const empty={seed:{...initial.data,status:'free',history:[],saved:[]},binding:initial.binding,virtual_now:initial.virtual_now};
  await load(empty,id('empty'));
  const free=await snap();
  await go('billing','No payments found');await click('View plans','Monthly plans');
  await text('Free with ads');await text('USD 12.99 per month');await heading('Compare your benefits');
  await capture('plans');await p.reload();await heading('Monthly plans');
  await p.goBack();await heading('No payments found');await click('Back to account','Your plan');
  await unchanged(free);
  // Paired seed events and receipts, including pre-authored end rows, appear only once.
  const historyRows=[];
  for(const row of accounts){
   await load(row,id(row.seed.account_id));const loaded=await snap();
   await go('activity','Subscription history');
   const rows=await p.locator('tbody tr').count();
   assert.equal(rows,row.seed.history.length);
   assert.equal(await p.getByText('Paid access ended',{exact:true}).count(),row.seed.status==='free'?1:0);
   await focused();await unchanged(loaded);historyRows.push(rows);
   await click('Back to account','Your plan');
  }
  await load(at('listener-cohort-1','2026-11-20T12:00:00Z'),id('november'));
  await go('billing','Order history');assert.equal(await p.locator('tbody tr').count(),23);
  assert.match(await p.locator('tbody tr').first().innerText(),/1 November 2026.*12\.99/);
  const policies={...initial.policies,scenario:initial.policies['read-only']};
  await load(null,id('read-only'),policies);
  const observer=await snap();
  await p.reload();await heading('Order history');
  await go('manage','Subscription options');await text('No subscription change is available.');
  assert.equal(await button('Cancel subscription').count(),0);
  await capture('read-only',{evaluationActivityRows:historyRows,novemberOrders:23});
  await unchanged(observer);
  await ctx.close();
  console.log('PASS: '+viewport.width+'px: two-tab stale prepare and confirm in both directions; explicit recovery; four identical-payload replays after reply loss; monthly orders, activity chronology and expiry; routes, focus, navigation, plans, eight evaluation timelines and read-only policy.');
 }
 return proof;
};
