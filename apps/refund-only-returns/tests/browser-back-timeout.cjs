'use strict';
const a=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const rt=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(__dirname,'../../../runtime'));
const {prepare}=require(rt+'/prepare.cjs'),{Client}=require(rt+'/client.cjs'),{start}=require(rt+'/web/server.cjs');
const profile=require('../evaluation/recount.cjs').profileAt('2026-12-18T09:00:00Z');
const baseline=process.env.BASELINE==='1';
let p,h,i,b,sequence=0;
(async()=>{
 p=prepare(path.join(__dirname,'..'));
 h=await start({app:p.app,registry:p.registry,run:'refund-back-timeout',profile:'scenario',stateDir:path.join(p.root,'state')});
 i=new Client(p.app,'infra',h.run,h.stateDir,'back-timeout-verifier',{registry:p.registry});await i.initialize();
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,chromiumSandbox:process.env.CHROMIUM_NO_SANDBOX!=='1'});
 const snapshot=()=>i.call('env.snapshot'),original=await snapshot();
 const reset=async()=>{const r=await i.call('env.load_seed',{expected_version:(await snapshot()).version,request_id:'seed-'+ ++sequence,data:profile.data,virtual_now:profile.virtual_now,bundle:{...original.snapshot.resources.bundle,dataset:profile.dataset}});a.equal(r.status,'ready');};
 let checks=0,passed=0;
 for(const [width,height] of [[1280,900],[390,844]]){
  const page=await b.newPage({viewport:{width,height},locale:'en-US',timezoneId:'UTC'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__backEvents=[];window.addEventListener('click',e=>{if(e.target.closest('button')?.textContent==='Back')window.__backEvents.push(e.timeStamp);},true);});
  const btn=name=>page.getByRole('button',{name,exact:true});
  const enter=async(mode)=>{
   await reset();await page.goto(h.accessUrl);
   await page.getByRole('textbox',{name:'Order number'}).fill('#20054');
   await btn('Find order').click();await btn('Prepare refund preview').waitFor();
   // Open a preview from an unscrolled order even on a small viewport.
   await page.evaluate(()=>window.scrollTo(0,0));
   await btn('Prepare refund preview').evaluate(el=>el.focus({preventScroll:true}));await page.keyboard.press('Enter');
   await btn('Confirm refund request').waitFor();
   await btn('Back').scrollIntoViewIfNeeded();const box=await btn('Back').boundingBox();
   const x=box.x+box.width/2,y=box.y+box.height/2;
   const initial=await snapshot();
   await page.evaluate(()=>{window.__backEvents=[];document.addEventListener('click',e=>{if(e.target.closest('button')?.textContent==='Back')window.__firstBackTime=e.timeStamp;},{capture:true,once:true});});
   await page.mouse.click(x,y);
   await page.getByRole('heading',{name:'Order detail',exact:true}).waitFor();
   if(mode==='wait')await btn('Review preview').waitFor();
   const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.textContent,[x,y]);
   a.equal(hit,'Back','The restored order Back is at the same physical click coordinate');
   return {x,y,initial,hit};
  };
  const cases=baseline?[['wait',1100],['wait',5000]]:[['repeat',100],['repeat',650],['wait',1000],['wait',5000],['move',100],['keyboard',100]];
  for(const [mode,delay] of cases){
   const {x,y,initial,hit}=await enter(mode);
   if(mode==='repeat'){
    // Target a genuine elapsed click-to-click interval. Navigation completes first.
    const remaining=await page.evaluate(ms=>Math.max(0,window.__firstBackTime+ms-performance.now()),delay);
    await page.waitForTimeout(remaining);
   }else await page.waitForTimeout(delay);
   if(mode==='move'){await page.mouse.move(x+40,y+20);await page.mouse.move(x,y);}
   const elapsed=await page.evaluate(()=>performance.now()-window.__firstBackTime);
   if(mode==='keyboard'){await btn('Back').focus();await page.keyboard.press('Enter');}
   else await page.mouse.click(x,y);
   if(mode!=='repeat'){
    await page.getByRole('heading',{name:'Order lookup',exact:true}).waitFor({timeout:3000}).catch(()=>{});
   }else await page.waitForTimeout(450);
   const order=page.url().includes('#page=order&order=history-54');
   const lookup=await page.getByRole('heading',{name:'Order lookup',exact:true}).isVisible();
   const actualElapsed=await page.evaluate(()=>window.__backEvents[1]-window.__backEvents[0]);
   if(mode==='repeat')a.ok(actualElapsed<1000,'test must exercise the actual one-second guard');
   if(mode==='wait')a.ok(actualElapsed>=1000,'test must exercise the expired guard');
   const good=mode==='repeat'?order&&!lookup:lookup&&!order;
   const changed=await snapshot();a.deepEqual(changed.version,initial.version);a.deepEqual(changed.snapshot.data,initial.snapshot.data);
   console.log(JSON.stringify({width,height,mode,delay,elapsedMs:Math.round(elapsed),clickIntervalMs:Math.round(actualElapsed),hit,order,lookup,stateUnchanged:true,pass:good}));
   checks++;passed+=Number(good);if(!baseline)a.ok(good,mode+' at '+delay+' ms');
   if(mode==='repeat'&&good){
    // Consumption is once: a subsequent explicitly selected Back still works.
    await btn('Back').focus();await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:'Order lookup',exact:true}).waitFor();
   }
  }
  a.deepEqual(errors,[]);await page.close();
 }
 console.log(JSON.stringify({checks,passed,baseline}));if(!baseline)a.equal(checks,passed);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await i?.close();await h?.close();p?.cleanup()});
