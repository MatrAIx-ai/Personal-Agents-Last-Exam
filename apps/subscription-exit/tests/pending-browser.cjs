'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const fixture=require('../fixtures/pending.json'),plugin=require('../plugin.cjs');
const expect=(r,status='ok')=>{a.equal(r.status,status,JSON.stringify(r));return r;};
(async()=>{
 const p=prepare(path.join(__dirname,'..'));let host,browser,infra,agent;
 try{
  host=await start({app:p.app,registry:p.registry,run:'pending-seed-browser',profile:'scenario',stateDir:path.join(p.root,'state')});
  infra=new Client(p.app,'infra',host.run,host.stateDir,'pending-browser-infra',{registry:p.registry});
  agent=new Client(p.app,'agent',host.run,host.stateDir,'pending-browser-agent',{registry:p.registry});
  await Promise.all([infra.initialize(),agent.initialize()]);
  const snap=async()=>expect(await infra.call('env.snapshot'));
  const read=async()=>expect(await agent.call('subscription-exit.read_status',{}));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,chromiumSandbox:true});
  for(const width of [1280,390]){
   const seed=structuredClone(fixture),prior=await snap(),bundle=structuredClone(prior.snapshot.resources.bundle);
   bundle.dataset.expected_counts.records=plugin.records(seed).length;
   expect(await infra.call('env.load_seed',{expected_version:prior.version,data:seed,bundle,request_id:'pending-'+width,virtual_now:'2026-01-15T10:00:00Z'}),'ready');
   const initial=await snap(),state=await read(),receipt=seed.action_receipts[0];
   a.equal(state.entitlement.entitlement,'cancellation_scheduled');
   a.deepEqual(state.history,seed.history);
   a.deepEqual(state.receipts,[receipt]);
   a.deepEqual(expect(await agent.call('subscription-exit.read_receipt',{receipt_id:receipt.id})).receipt,receipt);
   a.deepEqual(initial.snapshot.data.previews,seed.previews);
   const context=await browser.newContext({viewport:{width,height:width===1280?900:844},timezoneId:'UTC'});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
   const btn=name=>page.getByRole('button',{name,exact:true}),heading=async name=>page.getByRole('heading',{name,exact:true}).waitFor();
   const checkWidth=async()=>a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   const activity=async withdrawn=>{
    await heading('Subscription history');
    const table=page.getByRole('table'),cancel=table.getByRole('row').filter({hasText:'Cancellation scheduled'});
    a.equal(await cancel.count(),1);
    await cancel.getByText('14 January 2026',{exact:true}).waitFor();
    await cancel.getByText('Paid access until 1 February 2026',{exact:true}).waitFor();
    const rows=await table.getByRole('row').allTextContents();
    const before=rows.findIndex(t=>t.includes('Cancellation scheduled'));
    const after=rows.findIndex(t=>t.includes('Cancellation withdrawn'));
    if(withdrawn){a.ok(after>=0&&after<before);a.equal(await table.getByText('Cancellation withdrawn',{exact:true}).count(),1);}
    else a.equal(after,-1);
    await checkWidth();
   };
   await page.goto(host.accessUrl);await heading('Your plan');
   await page.getByText('Ending at the next billing date',{exact:true}).waitFor();await checkWidth();
   await btn('View subscription activity').click();await activity(false);
   await page.reload();await activity(false);
   if(process.env.PALE_SCREENSHOTS){fs.mkdirSync(process.env.PALE_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'pending-before-'+width+'.png'),fullPage:true});}
   a.deepEqual((await snap()).snapshot.data,initial.snapshot.data);
   a.deepEqual((await snap()).version,initial.version);
   await page.getByRole('link',{name:'Profile, account overview',exact:true}).click();await heading('Your plan');
   await btn('Manage subscription').click();await heading('Subscription options');
   await btn('Withdraw cancellation').click();await heading('Keep your subscription');
   await btn('Confirm withdrawal').click();await heading('Your plan stays active');
   const active=await read(),final=await snap();
   a.equal(active.entitlement.entitlement,'paid_active');
   a.deepEqual(active.history,seed.history);
   a.deepEqual(active.receipts[0],receipt);a.equal(active.receipts.length,2);
   a.equal(active.receipts[1].action,'revoke');a.equal(active.receipts[1].effective_at,receipt.effective_at);
   a.equal(final.snapshot.data.decision_revision,2);a.deepEqual(final.snapshot.data.previews.map(p=>p.status),['confirmed','confirmed']);
   await btn('View subscription activity').click();await activity(true);
   await page.reload();await activity(true);
   if(process.env.PALE_SCREENSHOTS)await page.screenshot({path:path.join(process.env.PALE_SCREENSHOTS,'pending-after-'+width+'.png'),fullPage:true});
   a.deepEqual((await snap()).snapshot.data,final.snapshot.data);a.deepEqual((await snap()).version,final.version);
   a.deepEqual(errors,[]);
   console.log('PASS '+width+'px: pending Account, one dated cancellation and effective date in Activity, independent MCP receipt, actual withdrawal, ordered cancellation/withdrawal after reload, no extra writes or browser errors.');
   await context.close();
  }
  console.log('Chromium '+browser.version()+'; sandbox enabled.');
 }finally{await Promise.allSettled([browser?.close(),infra?.close(),agent?.close()]);await host?.close();p.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
