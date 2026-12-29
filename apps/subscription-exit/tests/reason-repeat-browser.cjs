'use strict';
const a=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const fixture=require('../fixtures/minimal.json'),plugin=require('../plugin.cjs');
const expect=(r,status='ok')=>{a.equal(r.status,status,JSON.stringify(r));return r;};
(async()=>{
 const p=prepare(path.join(__dirname,'..'));let host,browser,infra;
 try{
  host=await start({app:p.app,registry:p.registry,run:'reason-repeat',profile:'scenario',stateDir:path.join(p.root,'state')});
  infra=new Client(p.app,'infra',host.run,host.stateDir,'reason-repeat-infra',{registry:p.registry});
  await infra.initialize();
  const snap=async()=>expect(await infra.call('env.snapshot'));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:!process.env.PALE_NO_SANDBOX});
  const baseline=process.env.PALE_BASELINE==='1';
  const cases=(baseline?[[390,844,700,.5],[390,844,900,.5]]:(process.env.PALE_REASON_WIDTH?[Number(process.env.PALE_REASON_WIDTH)]:[320,360,390,414,1280]).flatMap(width=>[700,900,1100].flatMap(delay=>[.2,.5,.8].map(frac=>[width,width===1280?900:844,delay,frac]))));
  let failures=0;
  for(const [width,height,delay,frac] of cases){
   const prior=await snap(),seed=structuredClone(fixture),bundle=structuredClone(prior.snapshot.resources.bundle);
   bundle.dataset.expected_counts.records=plugin.records(seed).length;
   expect(await infra.call('env.load_seed',{expected_version:prior.version,data:seed,bundle,request_id:'reason-'+width+'-'+delay+'-'+frac,virtual_now:'2026-01-15T10:00:00Z'}),'ready');
   const ctx=await browser.newContext({viewport:{width,height},timezoneId:'UTC'}),page=await ctx.newPage(),errors=[];
   page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
   const btn=name=>page.getByRole('button',{name,exact:true}),heading=name=>page.getByRole('heading',{name,exact:true}).waitFor();
   try{
    await page.goto(host.accessUrl);await heading('Your plan');
    await btn('Manage subscription').click();await heading('Subscription options');
    await btn('Cancel subscription').click();await heading('Before you cancel');
    const b=btn('Continue');
    await b.evaluate(n=>new Promise(resolve=>{const t=setInterval(()=>{if(!n.disabled){clearInterval(t);resolve();}},10);}));
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    const box=await b.boundingBox();a.ok(box);
    const x=box.x+box.width*frac,y=box.y+box.height/2;
    a.ok(y>=0&&y<height);const before=await snap();
    await page.mouse.click(x,y);await heading('What made you decide to leave?');
    await page.waitForTimeout(delay);
    const second=await page.evaluate(([x,y])=>{const n=document.elementFromPoint(x,y)?.closest('button');return n?{label:n.textContent,disabled:n.disabled}:null;},[x,y]);
    await page.mouse.click(x,y);await page.waitForTimeout(600);
    const actual=await page.locator('h1').innerText(),after=await snap();
    console.log('OBSERVED',width,height,delay,frac,'second',JSON.stringify(second),'heading',actual);
    a.equal(actual,'What made you decide to leave?');a.deepEqual(after.snapshot.data,before.snapshot.data);a.deepEqual(after.version,before.version);
    // A deliberate Keep still discards the preview, exactly once and without scheduling cancellation.
    await btn('Keep current plan').click();await page.getByText('Your plan was not changed.',{exact:true}).waitFor();
    const kept=await snap();
    a.equal(kept.snapshot.data.status,'paid_active');a.deepEqual(kept.snapshot.data.previews.map(x=>x.status),['abandoned']);a.equal(kept.snapshot.data.action_receipts.length,0);
    a.equal(kept.version.revision,after.version.revision+1);
    a.deepEqual(errors,[]);console.log('PASS',width,delay,frac);
   }catch(e){failures++;console.log('FAIL',width,delay,frac,e.message);}
   finally{await ctx.close();}
  }
  console.log('Chromium',browser.version(),'Node',process.version,'failures',failures,'of',cases.length);
  if(baseline)a.ok(failures>0,'reviewed code must reproduce at least one click-through');else a.equal(failures,0);
 }finally{await Promise.allSettled([browser?.close(),infra?.close()]);await host?.close();p.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
