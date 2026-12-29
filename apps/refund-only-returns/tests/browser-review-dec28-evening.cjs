'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const app='refund-only-returns',out=process.env.PALE_EVIDENCE_DIR,baseline=process.env.BASELINE==='1';
const profile=require('../evaluation/recount.cjs').profileAt('2026-12-18T09:00:00Z');
let p,h,i,b,sequence=0;
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});p=prepare(path.join(__dirname,'..'));h=await start({app:p.app,registry:p.registry,run:'refund-review-dec28-evening',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'review-verifier',{registry:p.registry});await i.initialize();
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,chromiumSandbox:process.env.CHROMIUM_NO_SANDBOX!=='1'});
 const snap=()=>i.call('env.snapshot'),original=await snap();
 const reset=async()=>{const r=await i.call('env.load_seed',{expected_version:(await snap()).version,request_id:'seed-'+ ++sequence,data:profile.data,virtual_now:profile.virtual_now,bundle:{...original.snapshot.resources.bundle,dataset:profile.dataset}});a.equal(r.status,'ready',JSON.stringify(r));};
 const advance=async()=>{const r=await i.call('env.advance_time',{expected_version:(await snap()).version,request_id:'time-'+ ++sequence,virtual_now:'2027-01-05T09:00:00.000Z'});a.equal(r.status,'committed',JSON.stringify(r));};
 const expected=(r,status)=>{const q=r.snapshot.data.requests.filter(q=>q.order_id==='history-54');a.equal(q.length,1);a.equal(q[0].status,status);return q[0];};
 let checks=0,passed=0;
 const record=(info,good)=>{checks++;passed+=Number(good);console.log(JSON.stringify({...info,pass:good}));if(!baseline)a.ok(good,JSON.stringify(info));};
 for(const [width,height] of [[390,664],[360,640],[1280,600],[1280,900]]){
  const page=await b.newPage({viewport:{width,height},locale:'en-US',timezoneId:'UTC'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const btn=n=>page.getByRole('button',{name:n,exact:true}),find=()=>page.getByRole('textbox',{name:'Order number'}),status=()=>page.getByRole('status');
  const open=async(id='20054')=>{await reset();await page.goto(h.accessUrl);await find().fill('#'+id);await btn('Find order').click();await btn('Refresh status').waitFor();};
  const prepareRequest=async()=>{await btn('Prepare refund preview').click();await btn('Confirm refund request').waitFor();};
  const confirm=async()=>{await prepareRequest();await btn('Confirm refund request').click();await status().getByText('Refund request submitted.').waitFor();};
  const shot=async n=>{if(out)await page.screenshot({path:path.join(out,width+'x'+height+'-'+n+'.png'),fullPage:false});};
  // Cancel from a scrolled position, verify the actual result bounds in the viewport, not merely CSS visibility.
  await open();await confirm();await btn('Cancel request…').click();await btn('Confirm cancellation').scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>window.scrollY);await btn('Confirm cancellation').click();
  await status().getByText('Refund request cancelled.').waitFor();await btn('Refresh status').waitFor();
  const bounds=await status().boundingBox(),after=await page.evaluate(()=>window.scrollY);
  const inFrame=!!bounds&&bounds.y>=0&&bounds.y+bounds.height<=height;
  expected(await snap(),'cancelled');record({width,height,case:'cancel-result-viewport',before,after,bounds},inFrame);await shot('cancel-result');
  // Check unrelated passage of return deadline must not stale-reject a still-confirmed cancellation or an open discard.
  for(const mode of ['cancel','discard']){
   await open();if(mode==='cancel'){await confirm();await btn('Cancel request…').click();}else await prepareRequest();
   await advance();const old=await snap();
   await btn(mode==='cancel'?'Confirm cancellation':'Discard preview').click();
   const success=mode==='cancel'?'Refund request cancelled.':'Preview discarded. No refund request was submitted.';
   await Promise.race([status().getByText(success).waitFor({timeout:5000}).catch(()=>{}),page.getByText('This request has changed. Refresh to see the latest status.',{exact:true}).waitFor({timeout:5000}).catch(()=>{})]);
   const changed=await snap(),q=changed.snapshot.data.requests.find(q=>q.order_id==='history-54'),good=q.status===(mode==='cancel'?'cancelled':'discarded')&&changed.version.revision===old.version.revision+1;
   record({width,height,case:'expiry-'+mode,status:q.status,beforeRevision:old.version.revision,afterRevision:changed.version.revision},good);await shot('expiry-'+mode);
  }
  // Genuine expiry still prevents confirmation (same scope).
  await open();await prepareRequest();await advance();const expired=await snap();await btn('Confirm refund request').click();
  await page.getByText('This request has changed. Refresh to see the latest status.',{exact:true}).waitFor();
  const unchanged=await snap();a.deepEqual(unchanged.version,expired.version);a.deepEqual(unchanged.snapshot.data,expired.snapshot.data);record({width,height,case:'expired-confirm-refused'},true);
  // Return to the previously scrolled order with two physical clicks at exactly the same viewport coordinate.
  // Wait for the first navigation to render so the second can land on the restored page as in the reported fault.
  for(const [delay,position] of [[60,'visible'],[450,'visible'],[100,'bottom'],[650,'bottom']]){
   await open('20038');const historical=await snap();const row=btn('View request 2 · dispatched');await row.scrollIntoViewIfNeeded();if(position==='bottom')await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   const scroll=await page.evaluate(()=>window.scrollY);await row.click();await btn('Refresh status').waitFor();
   const back=btn('Back');await back.scrollIntoViewIfNeeded();const box=await back.boundingBox();const x=box.x+box.width/2,y=box.y+box.height/2;
   await page.mouse.click(x,y);await row.waitFor();await page.waitForTimeout(delay);
   const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('a,button')?.outerHTML??null,[x,y]);
   await page.mouse.click(x,y);await page.waitForTimeout(300);
   const same=page.url().includes('#page=order&order=history-38'),restored=await page.evaluate(()=>window.scrollY);
   const unchangedBack=await snap();a.deepEqual(unchangedBack.version,historical.version);a.deepEqual(unchangedBack.snapshot.data,historical.snapshot.data);record({width,height,case:'back-same-point',delay,position,scroll,restored,hit},same&&Math.abs(scroll-restored)<=3);await shot('back-'+position+'-'+delay);
   if(!baseline){const credit=page.getByRole('link',{name:'Photo credit: Arduino GIGA R1 WiFi'});await credit.click();await page.getByRole('heading',{name:'Product photo credits'}).waitFor();await page.getByRole('link',{name:'Back to returns portal'}).click();await row.waitFor();a.match(page.url(),/#page=order&order=history-38/);await row.click();await btn('Refresh status').waitFor();await btn('Back').focus();await page.keyboard.press('Enter');await row.waitFor();a.match(page.url(),/#page=order&order=history-38/);}
  }
  a.deepEqual(errors,[]);await page.close();
 }
 console.log(JSON.stringify({checks,passed,baseline}));if(!baseline)a.equal(checks,passed);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await i?.close();await h?.close();p?.cleanup()});
