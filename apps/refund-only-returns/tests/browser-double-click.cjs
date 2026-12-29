'use strict';
const a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const full=require('../evaluation/seed.json'),dataset=require('../evaluation/dataset.json');
const baseline=process.env.BASELINE==='1',out=process.env.PALE_EVIDENCE_DIR;let p,h,i,b;
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});p=prepare(path.join(__dirname,'..'));h=await start({app:p.app,registry:p.registry,run:'refund-double-click',profile:'scenario',stateDir:path.join(p.root,'state')});i=new Client(p.app,'infra',h.run,h.stateDir,'double-click-verifier',{registry:p.registry});await i.initialize();b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,chromiumSandbox:true});
 const snap=()=>i.call('env.snapshot'),orig=await snap(),order=full.orders.find(x=>x.order_number==='20054');a.ok(order);
 let count=0,bad=0;
 const matrix=process.env.PALE_DOUBLE_CLICK_SLOW==='1'?[[1280,900,['top','30','60'],[650,750,850,1000]]]:process.env.PALE_DOUBLE_CLICK_FAST==='1'?[[1280,900,['30','top'],[450]]]:[[1280,900,['top','bottom','30','60'],[60,150,300,450,650,750,850,1000]],[1440,900,['bottom'],[300]],[1920,1080,['bottom'],[450]],[768,900,['bottom'],[300]],[390,844,['bottom'],[300,650,1000]]];
 for(const [width,height,positions,intervals] of matrix){
 const page=await b.newPage({viewport:{width,height},locale:'en-US',timezoneId:'Asia/Shanghai'}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const pos of positions)for(const ms of intervals)for(const mode of ['prepare','review']){
  const old=await snap();a.equal((await i.call('env.load_seed',{expected_version:old.version,request_id:'seed-'+(++count),data:full,virtual_now:'2026-12-31T23:59:59Z',bundle:{...orig.snapshot.resources.bundle,dataset}})).status,'ready');
  await page.goto(h.accessUrl);const field=page.getByLabel('Order number');await field.fill('#20054');await field.press('Enter');const btn=name=>page.getByRole('button',{name,exact:true});
  await btn('Prepare refund preview').waitFor();if(mode==='review'){await btn('Prepare refund preview').click();await btn('Confirm refund request').waitFor();await btn('Back').click();await btn('Review preview').waitFor()}
  const target=btn(mode==='prepare'?'Prepare refund preview':'Review preview');await target.scrollIntoViewIfNeeded();
  await page.evaluate(pos=>window.scrollTo(0,pos==='bottom'?document.documentElement.scrollHeight:pos==='top'?0:Number(pos)),pos);
  let box=await target.boundingBox();if(!box||box.y<0||box.y+box.height>height){await target.scrollIntoViewIfNeeded();box=await target.boundingBox()}
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.click(x,y);await page.waitForTimeout(ms);const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.textContent,[x,y]);await page.mouse.click(x,y);await page.waitForTimeout(700);if(!baseline)await btn('Confirm refund request').waitFor({timeout:15000});
  const requests=(await snap()).snapshot.data.requests.filter(r=>r.order_id===order.id),draft=requests.filter(r=>r.status==='draft'),confirmed=requests.filter(r=>r.status==='confirmed'),discarded=requests.filter(r=>r.status==='discarded');const good=draft.length===1&&!confirmed.length&&!discarded.length&&await btn('Confirm refund request').isVisible();
  console.log(JSON.stringify({width,height,pos,ms,mode,x,y,hit,status:requests.map(r=>r.status),review:await btn('Confirm refund request').isVisible(),good}));
  if(!good)bad++;if(!baseline){a.equal(good,true);a.ok(!['Confirm refund request','Discard preview'].includes(hit),'Decision control occupies prior activation coordinates');if(out&&width===1280&&ms===300)await page.screenshot({path:path.join(out,[width,pos,mode,ms].join('-')+'.png'),fullPage:true});
   const decision=count%2?'Confirm refund request':'Discard preview';if(count%3===0){await page.waitForFunction(name=>[...document.querySelectorAll('button')].some(button=>button.textContent===name&&!button.disabled),decision);await btn(decision).focus();a.equal(await btn(decision).evaluate(button=>document.activeElement===button),true);await page.keyboard.press('Enter')}else await btn(decision).click();await page.getByRole('status').getByText(count%2?'Refund request submitted.':'Preview discarded. No refund request was submitted.').waitFor();const after=(await snap()).snapshot.data.requests.filter(r=>r.order_id===order.id);a.equal(after.length,1);a.equal(after[0].status,count%2?'confirmed':'discarded');}
 }
 a.deepEqual(errors,[]);await page.close();
 }
 console.log(JSON.stringify({count,bad,passed:count-bad,baseline}));if(!baseline)a.equal(bad,0);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await i?.close();await h?.close();p?.cleanup()});
