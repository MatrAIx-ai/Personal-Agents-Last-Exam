'use strict';
const a=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const {withBundle}=require('../evaluation/build.cjs');
const expect=(r,status='ok')=>{a.equal(r.status,status,JSON.stringify(r));return r;};
(async()=>{
 const p=prepare(path.join(__dirname,'..'));let host,browser,infra;
 try{
  host=await start({app:p.app,registry:p.registry,run:'latest-review-browser',profile:'scenario',stateDir:path.join(p.root,'state')});
  infra=new Client(p.app,'infra',host.run,host.stateDir,'latest-review-infra',{registry:p.registry});await infra.initialize();
  const snap=async()=>expect(await infra.call('env.snapshot')),initial=await snap();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:!process.env.PALE_NO_SANDBOX});
  for(const width of (process.env.PALE_REVIEW_WIDTH?[Number(process.env.PALE_REVIEW_WIDTH)]:[1280,390])){
   let seq=0;
   const reset=async()=>{const last=await snap();const {data,binding,resources,virtual_now,policies}=initial.snapshot;expect(await infra.call('env.load_seed',{expected_version:last.version,data,binding,bundle:resources.bundle,virtual_now,policies,request_id:`latest-reset-${width}-${++seq}`}),'ready');};
   await reset();
   const viewport={width,height:width===390?844:900};
   const ctx=await browser.newContext({viewport,timezoneId:'UTC'});const page=await ctx.newPage(),pageErrors=[];
   page.on('pageerror',e=>pageErrors.push(e.message));page.setDefaultTimeout(12000);
   const btn=name=>page.getByRole('button',{name,exact:true}),head=name=>page.getByRole('heading',{name,exact:true}).waitFor(),click=async(name,marker)=>{await btn(name).click();await head(marker);};
   const open=async()=>{await page.goto(host.accessUrl);await head('Your plan');};
   const manage=()=>click('Manage subscription','Subscription options');
   const benefits=async()=>{await manage();await click('Cancel subscription','Before you cancel');};
   const review=async()=>{await benefits();await click('Continue','What made you decide to leave?');await click('Continue','What happens next');};
   const readError='We could not load this page. Check your connection and try again.';
   const writeError='We did not get a response. Retry this request or check your subscription activity.';
   const unchanged=async before=>{const after=await snap();a.deepEqual(after.snapshot.data,before.snapshot.data);a.deepEqual(after.version,before.version);};
   let dropRead=false,dropWrite=null;const writes=[];
   await page.route('**/api/call',async route=>{
    const req=route.request().postDataJSON();const op=req.name.split('.').at(-1);
    if(op==='read_status'&&dropRead)return route.abort('internetdisconnected');
    if(!req.arguments.request_id)return route.continue();
    if(dropWrite?.op===op&&dropWrite.mode==='offline'){dropWrite=null;writes.push({op,args:req.arguments,offline:true});return route.abort('internetdisconnected');}
    const response=await route.fetch(),r=await response.json();writes.push({op,args:req.arguments,status:r.status,duplicate:r.duplicate===true});
    if(dropWrite?.op===op&&dropWrite.mode==='lost'){dropWrite=null;a.equal(r.status,'committed');a.ok(!r.duplicate);return route.fulfill({response,body:''});}
    return route.fulfill({response});
   });
   try{
    await open();const pristine=await snap();
    for(const [route,label,marker] of [['billing','View order history','Order history'],['security','Account security','Sign-in and security'],['activity','View subscription activity','Subscription history'],['library','View saved favourites','Your favourites'],['manage','Manage subscription','Subscription options']]){
     dropRead=true;await btn(label).click();await page.getByText(readError,{exact:true}).waitFor();
     const hash=new URL(page.url()).hash;a.equal(hash,'#page='+route);dropRead=false;await click('Reload plan',marker);a.equal(new URL(page.url()).hash,hash);await unchanged(pristine);await click('Back to account','Your plan');
     console.log('PASS',width,'read failure/retry',route);
    }
    // A real flow reference is retained when the read fails on step navigation.
    await benefits();await click('Continue','What made you decide to leave?');dropRead=true;await btn('Continue').click();await page.getByText(readError,{exact:true}).waitFor();const hash=new URL(page.url()).hash;a.match(hash,/#page=confirm&view=/);
    dropRead=false;await click('Reload plan','What happens next');a.equal(new URL(page.url()).hash,hash);a.equal(await btn('Confirm cancellation').count(),1);await reset();await open();
    console.log('PASS',width,'read failure/retry flow reference');
    // Browser history and explicit back-to-account both restore account scroll.
    for(const method of ['history','button']){
     const row=btn('View saved favourites');await row.evaluate(b=>new Promise(resolve=>{const timer=setInterval(()=>{if(!b.disabled){clearInterval(timer);resolve();}},10);}));await row.scrollIntoViewIfNeeded();await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
     const prior=await page.evaluate(()=>scrollY);a.ok(prior>0);const target=await row.boundingBox();await page.mouse.click(target.x+target.width/2,target.y+target.height/2);await head('Your favourites');
     if(method==='history'){await page.goBack();await head('Your plan');}else await click('Back to account','Your plan');
     await page.waitForFunction(y=>Math.abs(scrollY-y)<=2,prior);a.ok(await page.locator('h1:focus').count());console.log('PASS',width,'account scroll',method,prior);
    }
    // Unknown writes: no response before commit and response lost after commit.
    for(const label of ['Confirm cancellation','Confirm withdrawal','Keep current plan'])for(const mode of ['offline','lost']){
     await reset();await open();await review();
     if(label==='Confirm withdrawal'){await click('Confirm cancellation','Your plan will change to Free');await click('Back to account','Your plan');await manage();await click('Withdraw cancellation','Keep your subscription');}
     const op=label==='Keep current plan'?'abandon':'confirm',before=await snap();dropWrite={op,mode};
     await btn(label).evaluate(b=>new Promise(resolve=>{const timer=setInterval(()=>{if(!b.disabled){clearInterval(timer);resolve();}},10);}));await btn(label).focus();await page.keyboard.press('Enter');const retry=btn('Retry '+label);await retry.waitFor();const notice=page.getByText(writeError,{exact:true});await notice.waitFor();
     await page.waitForFunction(()=>document.activeElement?.textContent.startsWith('Retry '));
     const box=await notice.boundingBox(),rb=await retry.boundingBox();a.ok(box&&rb);a.ok(box.y>=-1&&box.y+box.height<=viewport.height+1,JSON.stringify(box));a.ok(rb.y>=-1&&rb.y+rb.height<=viewport.height+1,JSON.stringify(rb));
     const first=writes.at(-1);const middle=await snap();if(mode==='offline')await unchanged(before);else a.equal(middle.version.revision,before.version.revision+1);
     await page.keyboard.press('Enter');await head(label==='Confirm cancellation'?'Your plan will change to Free':label==='Confirm withdrawal'?'Your plan stays active':'Subscription options');
     const replay=writes.at(-1);a.deepEqual(replay.args,first.args);a.equal(replay.duplicate,mode==='lost');const after=await snap();a.equal(after.version.revision,before.version.revision+1);console.log('PASS',width,label,mode,'visible and focused, one write');
    }
    // Exact UTC expiration using a never-subscribed seed; eligibility does not depend on host wall clock.
    const seed={...initial.snapshot.data,status:'free',phase:0,ended_at:null,history:[],saved:[],previews:[],action_receipts:[],decision_revision:0,period_start:'2026-12-01T00:00:00Z',period_end:'2027-02-01T00:00:00Z',next_period_end:'2027-03-01T00:00:00Z'};
    for(const [clock,shown] of [['2026-12-31T23:59:59Z',true],['2027-01-01T00:00:00Z',false],['2027-01-01T00:00:01Z',false]]){
     const prev=await snap();expect(await infra.call('env.load_seed',{...withBundle({seed,binding:initial.snapshot.binding,virtual_now:clock},prev,`offer-${width}-${clock}`),policies:initial.snapshot.policies}),'ready');
     await open();await page.reload();await head('Your plan');a.equal(await page.getByRole('region',{name:'Premium Individual offer'}).count(),shown?1:0);console.log('PASS',width,'offer',clock,shown);
    }
    a.deepEqual(pageErrors,[]);
   }finally{await ctx.close();}
  }
  console.log('PASS latest-review browser regressions',browser.version(),process.version);
 }finally{await Promise.allSettled([browser?.close(),infra?.close()]);await host?.close();p.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
