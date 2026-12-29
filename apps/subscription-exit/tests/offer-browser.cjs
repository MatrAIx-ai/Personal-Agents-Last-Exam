const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const rt=process.env.PALE_RUNTIME_ROOT,{prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const {at,withBundle}=require('../evaluation/build.cjs'),{chromium}=require(process.env.PLAYWRIGHT_MODULE);
(async()=>{const p=prepare(path.join(__dirname,'..'));let h,i,b,agent;try{
 h=await start({app:p.app,registry:p.registry,run:'offer-matched',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'offer-match',{registry:p.registry});
 agent=new Client(p.app,'agent',h.run,h.stateDir,'offer-independent',{registry:p.registry}); await Promise.all([i.initialize(),agent.initialize()]);
 const snap=async()=>await i.call('env.snapshot'),r=await snap();
 const seed={...r.snapshot.data,status:'free',phase:0,ended_at:null,history:[],saved:[],previews:[],action_receipts:[],decision_revision:0};
 a.equal((await i.call('env.load_seed',{expected_version:r.version,data:seed,bundle:withBundle({seed,binding:r.snapshot.binding,virtual_now:r.snapshot.virtual_now},r,'offer-match').bundle,policies:r.snapshot.policies,request_id:'offer-match'})).status,'ready');
 const s=await snap();
 a.equal((await i.call('env.advance_time',{expected_version:s.version,request_id:'offer-dec3',virtual_now:'2026-01-20T12:00:00Z'})).status,'committed');
 const before=await snap(),status=await agent.call('subscription-exit.read_status',{});a.equal(status.entitlement.access,'free');a.equal(status.entitlement.effective_end,null);a.equal(status.plan.price_notice_active,true);a.equal(status.plan.public_minor,1299);
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,chromiumSandbox:true});
 const errors=[],results=[],nonOfferResults=[],facts={};
 for (const width of [1363,390]) {
   const ctx=await b.newContext({viewport:{width,height:width===1363?936:844},timezoneId:'UTC'});
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)});
   await page.goto(h.accessUrl);const offer=page.getByRole('region',{name:'Premium Individual offer'});await offer.waitFor();
   a.ok((await offer.innerText()).includes('12.99'));a.deepEqual(await page.locator('.se-main').evaluate(n=>[...n.childNodes].filter(c=>c.nodeType===Node.TEXT_NODE&&c.textContent.trim()).map(c=>c.textContent)),[]);a.ok(await offer.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth===144&&img.naturalHeight===144}));
   a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   a.ok(await offer.evaluate(n=>n.getBoundingClientRect().bottom<=document.querySelector('.se-primary-card').getBoundingClientRect().top));
   await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'matched-free-offer-'+width+'.png'),fullPage:true});
   if(width===1363){const src=fs.readFileSync(process.env.PALE_LAYOUT_JS,'utf8');facts['21-free-overview-no-billing']=await page.evaluate('('+src+')()');facts['21-free-overview-no-billing'].shot='matched-free-offer-1363.png';}
   await page.getByRole('button',{name:'Try 3 months for $0'}).click();await page.getByRole('heading',{name:'Monthly plans'}).waitFor();await page.getByText('New subscriptions are not available here.',{exact:true}).waitFor();
   await page.goBack();await offer.waitFor();await page.reload();await offer.waitFor();a.deepEqual((await snap()).snapshot.data,before.snapshot.data);a.deepEqual((await snap()).version,before.version);
   results.push({width,clock:status.virtual_now,public_minor:status.plan.public_minor,decoded:true,cta:'read-only plans',reload:true,unchanged:true});
   await ctx.close();
 }
 for(const [account,clock,expected] of [
   ['listener-cohort-1','2026-01-20T12:00:00Z','paid_active'],
   ['listener-cohort-3','2026-01-31T18:03:00Z','cancellation_scheduled'],
   ['listener-cohort-2','2026-01-09T09:12:00Z','free']
 ]) {
   const prior=await snap(),row=at(account,clock);
   a.equal((await i.call('env.load_seed',{...withBundle(row,prior,'no-offer-'+account),policies:prior.snapshot.policies})).status,'ready');
   const unchanged=await snap(),current=await agent.call('subscription-exit.read_status',{});
   a.equal(current.entitlement.entitlement,expected);if(expected==='free')a.ok(current.entitlement.effective_end);
   for(const width of [1280,390]){
     const ctx=await b.newContext({viewport:{width,height:900},timezoneId:'UTC'});
     const page=await ctx.newPage();
     page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)});
     const check=async()=>{
       await page.getByRole('heading',{name:'Your plan',exact:true}).waitFor();
       a.equal(await page.getByRole('region',{name:'Premium Individual offer'}).count(),0);
       a.deepEqual(await page.locator('.se-main').evaluate(n=>[...n.childNodes].filter(c=>c.nodeType===Node.TEXT_NODE&&c.textContent.trim()).map(c=>c.textContent)),[]);
       a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
     };
     await page.goto(h.accessUrl);await check();await page.reload();await check();
     await page.getByRole('button',{name:'Account security',exact:true}).click();await page.getByRole('heading',{name:'Sign-in and security'}).waitFor();
     await page.getByRole('button',{name:'Back to account',exact:true}).click();await check();
     await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'non-offer-'+expected+'-'+width+'.png'),fullPage:true});
     a.deepEqual((await snap()).snapshot.data,unchanged.snapshot.data);a.deepEqual((await snap()).version,unchanged.version);
     nonOfferResults.push({account,clock,expected,width,offerAbsent:true,noStrayText:true,reload:true,navigation:true,unchanged:true});
     await ctx.close();
   }
 }
 a.deepEqual(errors,[]);fs.writeFileSync(path.join(process.env.PALE_SCREENSHOTS,'offer-focused.json'),JSON.stringify({browser:b.version(),errors,results,nonOfferResults},null,2));fs.writeFileSync(path.join(process.env.PALE_SCREENSHOTS,'offer-facts.json'),JSON.stringify(facts,null,2));
 console.log('PASS: Free offer and all three non-offer states at desktop and mobile; no stray text, no mutation, exact image and price, zero browser errors.');
 }finally{await Promise.allSettled([b?.close(),i?.close(),agent?.close()]);await h?.close();p?.cleanup();}})().catch(e=>{console.error(e);process.exitCode=1});
