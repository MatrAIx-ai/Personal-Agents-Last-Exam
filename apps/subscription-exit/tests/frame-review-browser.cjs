'use strict';
const a=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const plugin=require('../plugin.cjs');
const expect=(r,status='ok')=>{a.equal(r.status,status,JSON.stringify(r));return r;};
(async()=>{
 const p=prepare(path.join(__dirname,'..'));let host,browser,infra,agent;
 try{
  host=await start({app:p.app,registry:p.registry,run:'frame-review',profile:'scenario',stateDir:path.join(p.root,'state')});
  infra=new Client(p.app,'infra',host.run,host.stateDir,'frame-review-infra',{registry:p.registry});
  agent=new Client(p.app,'agent',host.run,host.stateDir,'frame-review-agent',{registry:p.registry});
  await Promise.all([infra.initialize(),agent.initialize()]);
  const snap=async()=>expect(await infra.call('env.snapshot')),original=await snap();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:!process.env.PALE_NO_SANDBOX});
  for(const fixtureName of ['minimal','pending','free','never-subscribed']){
   const seed=structuredClone(require('../fixtures/'+(fixtureName==='never-subscribed'?'minimal':fixtureName)+'.json')),before=await snap(),bundle=structuredClone(original.snapshot.resources.bundle);
   if(fixtureName==='never-subscribed')Object.assign(seed,{status:'free',phase:0,ended_at:null,history:[],saved:[],previews:[],action_receipts:[],decision_revision:0});
   bundle.dataset.expected_counts.records=plugin.records(seed).length;
   expect(await infra.call('env.load_seed',{expected_version:before.version,data:seed,binding:original.snapshot.binding,bundle,policies:original.snapshot.policies,virtual_now:fixtureName==='free'?'2026-02-02T00:00:00Z':original.snapshot.virtual_now,request_id:'frame-'+fixtureName}),'ready');
   const pristine=await snap(),current=expect(await agent.call('subscription-exit.read_status',{}));
   for(const width of [1280,390]){
    const viewport={width,height:width===390?844:900},ctx=await browser.newContext({viewport,timezoneId:'UTC',hasTouch:width===390}),page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('request',r=>{if(new URL(r.url()).origin!==host.url)errors.push('external request '+r.url());});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
    try{
     const head=name=>page.getByRole('heading',{name,exact:true}).waitFor();
     const frame=async()=>{
      const profile=page.getByRole('link',{name:'Profile, account overview',exact:true});a.ok(await profile.isVisible());
      a.equal(await profile.locator('.se-profile-avatar svg[aria-hidden="true"]').count(),1);
      const footer=page.getByRole('contentinfo');a.equal(await footer.count(),1);
      const groups=footer.locator('.se-footer-group');a.equal(await groups.count(),3);
      const links=footer.getByRole('link');a.equal(await links.count(),7);
      const urls=await links.evaluateAll(ns=>ns.map(n=>n.getAttribute('href')));
      a.ok(urls.every(x=>/^#page=(account|security|manage|plans|billing|activity|library)$/.test(x)));
      a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'no lateral page overflow');
      const broken=await page.locator('img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode()));return imgs.filter(i=>!i.complete||!i.naturalWidth).length;});a.equal(broken,0);
     };
     await page.goto(host.accessUrl);await head('Your plan');await frame();
     const rows=page.locator('.se-overview-row');a.equal(await rows.count(),5);
     for(const row of await rows.all()){a.equal(await row.locator('.se-row-icon svg[aria-hidden="true"]').count(),1);a.ok(await row.isVisible());}
     if(process.env.PALE_SCREENSHOTS&&fixtureName==='never-subscribed')await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'frame-overview-'+width+'.png'),fullPage:true});
     await page.getByRole('button',{name:'Account security',exact:true}).click();await head('Sign-in and security');await frame();
     const values=await page.locator('.se-security-row').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.querySelector('dt').textContent,n.querySelector('dd').textContent])));
     a.deepEqual(values,{'Account name':current.account_name,'Sign-in status':'Signed in','Login method':'Account access link','Email address':'Not available in this account view'});
     a.equal(await page.locator('.se-security-list input,.se-security-list button').count(),0);
     await page.reload();await head('Sign-in and security');await frame();
     if(process.env.PALE_SCREENSHOTS&&fixtureName==='never-subscribed')await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'frame-security-'+width+'.png'),fullPage:true});
     const footer=page.getByRole('contentinfo');
     for(const [label,marker] of [['Your account','Your plan'],['Manage your plan','Subscription options'],['Compare available plans','Monthly plans'],['Order history',fixtureName==='never-subscribed'?'No payments found':'Order history'],['Subscription history','Subscription history'],['Saved library','Your favourites'],['Sign-in and security','Sign-in and security']]){
      await footer.getByRole('link',{name:label,exact:true}).click();await head(marker);await frame();
     }
     await page.getByRole('link',{name:'Profile, account overview',exact:true}).click();await head('Your plan');await frame();
     const after=await snap();a.deepEqual(after.snapshot.data,pristine.snapshot.data);a.deepEqual(after.version,pristine.version);a.deepEqual(errors,[]);
     console.log('PASS',fixtureName,width,'profile/avatar, five original row icons, seven footer links, exact account/security rows, reload, no new write, no overflow/errors');
    }finally{await ctx.close();}
   }
  }
  console.log('PASS frame and security 8/8',browser.version(),process.version);
 }finally{await Promise.allSettled([browser?.close(),infra?.close(),agent?.close()]);await host?.close();p.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
