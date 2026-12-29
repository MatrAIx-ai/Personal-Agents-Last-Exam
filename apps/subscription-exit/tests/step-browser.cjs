'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const fixture=require('../fixtures/minimal.json'),plugin=require('../plugin.cjs');
const expect=(r,status='ok')=>{a.equal(r.status,status,JSON.stringify(r));return r;};
(async()=>{
 const p=prepare(path.join(__dirname,'..'));let host,browser,infra;
 try{
  host=await start({app:p.app,registry:p.registry,run:'step-browser',profile:'scenario',stateDir:path.join(p.root,'state')});
  infra=new Client(p.app,'infra',host.run,host.stateDir,'step-browser-infra',{registry:p.registry});
  await infra.initialize();
  const snap=async()=>expect(await infra.call('env.snapshot'));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:true});
  let failures=0;
  const baseline=process.env.PALE_BASELINE==='1';
  const cases=[[1280,900,600,'reason'],[1280,900,800,'reason'],[1280,900,1000,'reason'],[390,844,600,'reason'],[390,844,800,'reason'],[390,844,1000,'reason'],[1280,900,60,'reason'],[1280,900,300,'reason'],[1440,900,180,'reason'],[1920,1080,300,'reason'],[390,844,60,'benefits'],[390,844,300,'benefits'],[390,844,180,'reason'],[1280,900,180,'benefits'],[1280,900,180,'manage'],[1280,900,180,'back']];
  for(const [width,height,delay,stage] of cases){
   const prior=await snap(),seed=structuredClone(fixture),bundle=structuredClone(prior.snapshot.resources.bundle);
   bundle.dataset.expected_counts.records=plugin.records(seed).length;
   expect(await infra.call('env.load_seed',{expected_version:prior.version,data:seed,bundle,request_id:'step-'+width+'-'+delay+'-'+stage,virtual_now:'2026-01-15T10:00:00Z'}),'ready');
   const context=await browser.newContext({viewport:{width,height},timezoneId:'UTC'}),page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   const btn=name=>page.getByRole('button',{name,exact:true}),heading=name=>page.getByRole('heading',{name,exact:true}).waitFor();
   async function pair(label){
    const b=btn(label);
    await b.waitFor();await b.scrollIntoViewIfNeeded();
    await b.evaluate(n=>new Promise(resolve=>{const t=setInterval(()=>{if(!n.disabled){clearInterval(t);resolve();}},10);}));
    if(width===390&&stage==='benefits')await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    const box=await b.boundingBox();a.ok(box);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    a.ok(y>=0&&y<height);
    await page.mouse.click(x,y);await page.waitForTimeout(delay);
    const second=await page.evaluate(([x,y])=>{const n=document.elementFromPoint(x,y)?.closest('button');return n?{label:n.textContent,disabled:n.disabled}:null;},[x,y]);
    await page.mouse.click(x,y);await page.waitForTimeout(700);
    return second;
   }
   try{
    await page.goto(host.accessUrl);await heading('Your plan');
    if(stage==='manage'){const second=await pair('Manage subscription');await heading('Subscription options');a.equal((await snap()).snapshot.data.previews.length,0);console.log('PASS',width,stage,delay,JSON.stringify(second));continue;}
    await btn('Manage subscription').click();await heading('Subscription options');
    await btn('Cancel subscription').click();await heading('Before you cancel');
    if(stage!=='benefits'){await btn('Continue').click();await heading('What made you decide to leave?');}
    if(stage==='back'){await btn('Continue').click();await heading('What happens next');}
    const before=await snap(),second=await pair(stage==='back'?'Back':'Continue'),after=await snap();
    const expected=stage==='reason'?'What happens next':'What made you decide to leave?';
    const actual=await page.locator('h1').innerText();
    console.log('OBSERVED',width,height,stage,delay,'second',JSON.stringify(second),'heading',actual,'status',after.snapshot.data.status,'previews',JSON.stringify(after.snapshot.data.previews.map(x=>x.status)));
    if(process.env.PALE_SCREENSHOTS&&((width===1280&&delay===300)||(width===390&&delay===300))){
     fs.mkdirSync(process.env.PALE_SCREENSHOTS,{recursive:true});
     await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,(baseline?'old':'fixed')+'-'+width+'-'+stage+'.png'),fullPage:true});
    }
    if(!baseline&&stage==='reason'&&delay>550)a.ok(!second||!['Confirm cancellation','Keep current plan'].includes(second.label),'Final decision must not occupy prior Continue coordinates');
    if(baseline)a.equal(await page.getByRole('heading',{name:expected,exact:true}).count(),1);else await heading(expected);a.deepEqual(after.snapshot.data,before.snapshot.data);a.deepEqual(after.version,before.version);
    if(stage==='reason'){
     await btn('Confirm cancellation').click();await heading('Your plan will change to Free');
     const confirmed=(await snap()).snapshot.data;a.equal(confirmed.status,'cancellation_scheduled');a.equal(confirmed.action_receipts.length,1);
    }else{await btn('Keep current plan').click();await page.getByText('Your plan was not changed.',{exact:true}).waitFor();const closed=(await snap()).snapshot.data;a.equal(closed.status,'paid_active');a.equal(closed.action_receipts.length,0);a.equal(closed.previews[0].status,'abandoned');}
    a.deepEqual(errors,[]);console.log('PASS',width,stage,delay,'separate deliberate action');
   }catch(e){failures++;console.log('FAIL',width,stage,delay,e.message);}
   finally{await context.close();}
  }
  console.log('Chromium',browser.version(),'Node',process.version,'failures',failures,'of',cases.length);
  if(baseline)a.ok(failures>0,'Old code should reproduce click-through');
  else a.equal(failures,0);
 }finally{await Promise.allSettled([browser?.close(),infra?.close()]);await host?.close();p.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
