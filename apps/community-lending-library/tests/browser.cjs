'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE||'playwright');
const root=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime'), APP='community-lending-library';
const {prepare}=require(path.join(root,'prepare.cjs')),{start}=require(path.join(root,'web/server.cjs')),{Client}=require(path.join(root,'client.cjs'));
const {build}=require('../fixtures/scenarios.cjs');
const screenDir=process.env.PALE_LENDING_SCREEN_DIR;
const {datasetFor}=require('../data/provenance.cjs');
const facts=require('../data/indy-public-facts.json').rows;
const when=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'}).format(new Date(t))+' (Shanghai time)';

async function main(){
 const p=prepare(path.resolve(__dirname,'..')),stateDir=p.root+'/visual',hosts=[],clients=[];
 let browser;
 const markers=[], layout={};
 const layoutSource=process.env.PALE_LAYOUT_JS?fs.readFileSync(process.env.PALE_LAYOUT_JS,'utf8'):null;
 const layoutDir=process.env.PALE_LENDING_LAYOUT_DIR;
 try{
  browser=await chromium.launch({chromiumSandbox:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  console.log('Browser '+browser.version()+' · Node '+process.version+' · viewport 1280 × 850');
  async function boot(run,preset,member,options={}){
   const infra=new Client(APP,'infra',run,stateDir,run+'-infra',{registry:p.registry,initialProfile:'sandbox'});
   const agent=new Client(APP,'agent',run,stateDir,run+'-agent',{registry:p.registry});clients.push(infra,agent);
   await Promise.all([infra.initialize(),agent.initialize()]);
   const data=()=>infra.call('env.snapshot');
   const before=await data();assert.equal(before.status,'ok');
   const d=preset==='evaluation'?require('../data/evaluation-v1.json'):null;
   const prefix=preset.startsWith('prefix:')?JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'../data/generate.cjs'),'--until',preset.slice(7),'--profile'])):null;
   const {profile,...seed}=prefix|| (d?{data:structuredClone(d),binding:structuredClone(require('../data/evaluation-binding-v1.json')),virtual_now:d.materialized_at}:build(preset));
   if(member){seed.data.member_id=member;seed.binding.accounts[0].owner_person_id=member;}
   const loaded=await infra.call('env.load_seed',{...seed,bundle:{...before.snapshot.resources.bundle,dataset:d||prefix?datasetFor(seed.data):datasetFor(seed.data,before.snapshot.resources.bundle.dataset)},expected_version:before.version,request_id:run+'-seed'});
   assert.equal(loaded.status,'ready',JSON.stringify(loaded));
   const host=await start({app:APP,registry:p.registry,run,stateDir,profile:'sandbox'});hosts.push(host);
   const page=await browser.newPage({viewport:{width:1280,height:850},...options}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(new URL(r.url()).origin!==host.url)errors.push('Unexpected asset or external request');});
   page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
   let lastDeliberate=null;
   const press=async label=>{
    const target=page.getByRole('button',{name:label,exact:true});
    await target.scrollIntoViewIfNeeded();
    const b=await target.boundingBox(), now=performance.now();
    // Ordinary single clicks on a newly drawn control in the same physical
    // place are deliberate separate actions, not the rapid-click cases below.
    if(lastDeliberate&&Math.hypot(b.x+b.width/2-lastDeliberate.x,b.y+b.height/2-lastDeliberate.y)<=20)await page.waitForTimeout(800);
    await target.click();lastDeliberate={x:b.x+b.width/2,y:b.y+b.height/2,at:performance.now()};
   };
   const text=str=>page.getByText(str,{exact:false}).first().waitFor({state:'visible'});
   const apply=async(id,operation,payload)=>{
    const d=await data();
    const r=await infra.call('env.apply_event',{expected_version:d.version,event:{event_id:id,at:d.snapshot.virtual_now,operation:APP+'.'+operation,payload}});
    assert.equal(r.status,'committed',JSON.stringify(r));return r;
   };
   const screen=async(id,expected)=>{
    const name=id+'.png',s=await data();
    if(screenDir||layoutDir){
     await page.evaluate('document.fonts.ready');
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
     await page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    }
    const measure={'30-evaluation-catalog':'catalog-browse','02-item':'item-availability'}[id];
    if(measure&&layoutDir&&layoutSource){
      fs.mkdirSync(layoutDir,{recursive:true});await page.evaluate('document.fonts.ready');
      const f=await page.evaluate('('+layoutSource+')()'), shot='candidate-'+measure+'.jpg';
      await page.screenshot({path:path.join(layoutDir,shot),type:'jpeg',quality:70,fullPage:true,clip:{x:0,y:0,width:f.viewport,height:Math.min(2400,f.scroll_h)}});
      layout[measure]={...f,url:'http://127.0.0.1/'+new URL(page.url()).hash,shot};
    }
    if(screenDir){fs.mkdirSync(screenDir,{recursive:true});await page.screenshot({path:path.join(screenDir,name),fullPage:false});}
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:fictional|simulated|demonstration)\b|Lending state loaded|real handovers|[Cc]ustody is unchanged|[Ii]nvalidate this request|no custody change/i);
    const d=s.snapshot.data, heading=await page.getByRole('heading',{level:2}).innerText(), status=await page.locator('#status').innerText();
    const alerts=(await page.getByRole('alert').allTextContents()).filter(Boolean);
    const visible=(await page.locator('article h3').allTextContents()).slice(0,3).join(', ');
    const observed=[heading,status,visible,alerts.join('; '), 'Core: '+d.holds.filter(h=>h.status==='open').length+' open holds, '+d.loans.filter(l=>!l.returned_at).length+' active loans, '+d.attempts.filter(r=>r.status==='pending').length+' pending desk requests and '+d.queue.length+' queue entries'].filter(Boolean).join(' | ');
    markers.push({shot:name,run,expected,observed,version:s.version,virtual_now:s.snapshot.virtual_now});
   };
   await page.goto(host.accessUrl);try {await text('Search the cooperative catalog');} catch (error) {console.error(JSON.stringify({status:await page.locator('body').innerText(),errors}));throw error;}
   return {agent,page,press,text,data,screen,apply,errors,host,close:()=>Promise.allSettled([page.close(),agent.close(),infra.close(),host.close()])};
  }
  if(process.env.PALE_LENDING_DEC29_ONLY==='1'){
   let passed=0,failures=0;
   const selected=process.env.PALE_LENDING_DEC29_CASE;
   const run=async(name,width,fn)=>{
    if(selected&&selected!==name)return;
    const r=await boot('dec29-'+name+'-'+width,'evaluation',undefined,{viewport:{width,height:width===1280?900:844},hasTouch:width<500});
    try{await fn(r);assert.deepEqual(r.errors,[]);passed++;console.log('PASS dec29 '+name+' '+width);}
    catch(e){failures++;console.error('FAIL dec29 '+name+' '+width+' '+e.stack);console.error(JSON.stringify({hash:await r.page.evaluate(()=>location.hash),scroll:await r.page.evaluate(()=>scrollY),status:await r.page.locator('#status').innerText(),body:(await r.page.locator('body').innerText()).slice(0,600),errors:r.errors}));}
    finally{await r.close();}
   };
   const buttonPoint=async button=>{await button.scrollIntoViewIfNeeded();const b=await button.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2};};
   const pressPoint=async(r,point)=>{if(r.page.viewportSize().width<500)await r.page.touchscreen.tap(point.x,point.y);else await r.page.mouse.click(point.x,point.y);};
   const receiptVisible=async(r,receipt)=>{
    await receipt.waitFor();const b=await receipt.boundingBox(), v=r.page.viewportSize();
    assert.ok(b.y>=-1&&b.y+b.height<=v.height+1&&b.x>=-1&&b.x+b.width<=v.width+1,JSON.stringify({b,v}));
   };
   const createHold=async(r)=>{
    const item=await r.agent.call(APP+'.get_item',{item_id:'I7'}),copy=item.copies.find(c=>c.status==='available').id;
    const hold=await r.agent.call(APP+'.confirm_hold',{item_id:'I7',copy_id:copy,expected_version:item.version,request_id:'dec29-hold'});
    assert.equal(hold.status,'committed');return {hold,copy};
   };
   for(const width of [1280,390]){
    await run('pagination',width,async r=>{
     const next=r.page.getByRole('button',{name:'Next page',exact:true});await next.scrollIntoViewIfNeeded();const former=await r.page.evaluate(()=>scrollY);
     await next.click();await r.text('13–24 of 44 results');
     for(const old of ['13–24 of 44 results','1–12 of 44 results']){
      await r.page.waitForFunction(()=>document.activeElement.matches('[data-result-start]'),null,{timeout:3000});
      const box=await r.page.locator('.item-grid .record').first().boundingBox();
      const now=await r.page.evaluate(()=>scrollY);assert.ok(box.y>=-1&&box.y<r.page.viewportSize().height,JSON.stringify({box,former,now,old}));
      if(old.startsWith('13')){await r.page.goBack();await r.text('1–12 of 44 results');assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-former)<5,'Back position');await next.click();await r.text('13–24 of 44 results');await r.page.getByRole('button',{name:'Previous page',exact:true}).click();await r.text('1–12 of 44 results');}
     }
    });
    await run('waitlist',width,async r=>{
     await r.press('Holds and queue');await r.text('Your queue positions');
     const leave=r.page.getByRole('button',{name:/Leave waitlist for Easy-Grip Animal Stampers/});const pt=await buttonPoint(leave);
     const before=await r.data(), scroll=await r.page.evaluate(()=>scrollY);
     await pressPoint(r,pt);
     const receipt=r.page.locator('section').filter({has:r.page.getByRole('heading',{name:'Your queue positions',exact:true})}).locator('.action-receipt');
     await receiptVisible(r,receipt);
     assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-scroll)<15,'left waitlist scroll moved too far');
     const after=await r.data();assert.equal(after.version.revision,before.version.revision+1);assert.equal((await r.agent.call(APP+'.list_holds')).queue.length,0);
     await r.page.waitForTimeout(1000);await pressPoint(r,pt);await r.page.waitForTimeout(150);
     assert.deepEqual((await r.data()).version,after.version);
     assert.equal(await r.page.evaluate(()=>document.activeElement.dataset.recordKey),'I41');
    });
    await run('renew',width,async r=>{
     const {hold,copy}=await createHold(r);
     const checkout=await r.agent.call(APP+'.request_checkout',{hold_id:hold.hold.id,expected_version:hold.version,request_id:'dec29-checkout'});assert.equal(checkout.status,'committed');
     await r.apply('dec29-desk','desk_outcome',{operation:'checkout',attempt:checkout.attempt.attempt,outcome:'accepted',member_id:'M1',copy_id:copy});
     await r.press('Current loans');await r.text('On loan now');const loans=r.page.locator('.scroll-table').first().locator('tbody tr');assert.equal(await loans.count(),2);
     const first=loans.first();const second=loans.last();const id=await first.getAttribute('data-record-key'),other=await second.getAttribute('data-record-key');
     await first.getByRole('button',{name:/^Preview renewal/}).click();
     const go=first.getByRole('button',{name:'Confirm renewal',exact:true}),pt=await buttonPoint(go);
     const before=await r.data(),otherBefore=before.snapshot.data.loans.find(l=>l.id===other);
     await pressPoint(r,pt);
     const receipt=first.locator('.action-receipt').filter({hasText:'Renewal confirmed.'});await receiptVisible(r,receipt);
     const after=await r.data();assert.equal(after.version.revision,before.version.revision+1);assert.equal(after.snapshot.data.loans.find(l=>l.id===id).renewed,true);
     for(const gap of [800,1000,1500]){
      await r.page.waitForTimeout(gap);
      const under=await r.page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.textContent||'',pt);
      assert.doesNotMatch(under,/Request return|Confirm cancellation|Leave waitlist/);
      await pressPoint(r,pt);await r.page.waitForTimeout(100);
      assert.deepEqual((await r.data()).version,after.version);assert.deepEqual((await r.data()).snapshot.data.loans.find(l=>l.id===other),otherBefore);
     }
     const ret=second.getByRole('button',{name:/^Request return/});await ret.click();await receiptVisible(r,second.locator('.action-receipt').filter({hasText:'Return requested.'}));
     assert.equal((await r.data()).version.revision,after.version.revision+1);
    });
    await run('cancel',width,async r=>{
     const {hold}=await createHold(r);
     await r.press('Holds and queue');await r.text('Your queue positions');
     const open=r.page.getByRole('button',{name:/^Cancel hold for /});await open.click();
     const go=r.page.getByRole('button',{name:'Confirm cancellation',exact:true}),pt=await buttonPoint(go),before=await r.data();
     await pressPoint(r,pt);
     const receipt=r.page.locator('section').filter({has:r.page.getByRole('heading',{name:'Open holds',exact:true})}).locator('.action-receipt').filter({hasText:'Hold cancelled.'});
     await receiptVisible(r,receipt);const after=await r.data();assert.equal(after.version.revision,before.version.revision+1);
     assert.equal(after.snapshot.data.holds.find(h=>h.id===hold.hold.id).status,'cancelled');
     for(const gap of [800,1000,1500]){
      await r.page.waitForTimeout(gap);
      const under=await r.page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.textContent||'',pt);
      assert.doesNotMatch(under,/Request return|Confirm cancellation|Leave waitlist/);
      await pressPoint(r,pt);await r.page.waitForTimeout(100);
      assert.deepEqual((await r.data()).version,after.version);assert.deepEqual((await r.data()).snapshot.data.queue,before.snapshot.data.queue);
     }
     const leave=r.page.getByRole('button',{name:/Leave waitlist for Easy-Grip Animal Stampers/});await leave.click();await receiptVisible(r,r.page.locator('section').filter({has:r.page.getByRole('heading',{name:'Your queue positions',exact:true})}).locator('.action-receipt'));
     assert.equal((await r.data()).version.revision,after.version.revision+1);
    });
   }
   console.log('DEC29 '+passed+' passed, '+failures+' failed');assert.equal(failures,0);
   return;
  }
  if(process.env.PALE_LENDING_EVENING_TWO_LOANS==='1'){
   const r=await boot('evening-two-loans','evaluation',undefined,{viewport:{width:390,height:844},hasTouch:true});
   try{
    const item=await r.agent.call(APP+'.get_item',{item_id:'I7'}),copy=item.copies.find(c=>c.status==='available').id;
    const hold=await r.agent.call(APP+'.confirm_hold',{item_id:'I7',copy_id:copy,expected_version:item.version,request_id:'evening-two-hold'});
    assert.equal(hold.status,'committed');
    const checkout=await r.agent.call(APP+'.request_checkout',{hold_id:hold.hold.id,expected_version:hold.version,request_id:'evening-two-checkout'});
    assert.equal(checkout.status,'committed');
    await r.apply('evening-two-desk','desk_outcome',{operation:'checkout',attempt:checkout.attempt.attempt,outcome:'accepted',member_id:'M1',copy_id:copy});
    await r.press('Current loans');await r.text('On loan now');
    const loans=r.page.locator('.scroll-table').first().locator('tbody tr');assert.equal(await loans.count(),2);
    const confirm=r.page.getByRole('button',{name:/Preview renewal for Rotary Cutter/});await confirm.click();
    const discard=r.page.getByRole('button',{name:'Discard preview',exact:true});await discard.scrollIntoViewIfNeeded();
    const b=await discard.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,before=await r.data();
    await r.page.touchscreen.tap(x,y);await r.page.waitForTimeout(1100);await r.page.touchscreen.tap(x,y);await r.page.waitForTimeout(200);
    assert.deepEqual((await r.data()).version,before.version);assert.deepEqual((await r.data()).snapshot.data,before.snapshot.data);
    const ret=loans.last().getByRole('button',{name:/^Request return/});await ret.scrollIntoViewIfNeeded();await ret.focus();await ret.press('Enter');
    const receipt=loans.last().locator('.action-receipt').filter({hasText:'Return requested.'});await receipt.waitFor();
    const rb=await receipt.boundingBox();assert.ok(rb.x>=-1&&rb.x+rb.width<=391&&rb.y>=-1&&rb.y+rb.height<=845,JSON.stringify(rb));
    assert.equal((await r.data()).version.revision,before.version.revision+1);
    assert.equal(await r.page.evaluate(()=>document.activeElement.dataset.recordKey),await loans.last().getAttribute('data-record-key'));
    console.log('PASS evening two active loans: 1100ms discard unchanged; intentional second-row request visibly confirmed and focused');
   }finally{await r.close();}
   return;
  }
  // Dec 28 evening re-review: all reported scenarios through the real Web
  // Host and independent Core readbacks, not browser DOM-only substitutes.
  if(process.env.PALE_LENDING_EVENING_ONLY==='1'){
   const visible=async(r,selector,message)=>{
    const receipt=r.page.locator(selector).filter({hasText:message});
    await receipt.waitFor();
    const b=await receipt.boundingBox(),v=r.page.viewportSize();
    assert.ok(b.y>=-1&&b.y+b.height<=v.height+1&&b.x>=-1&&b.x+b.width<=v.width+1,JSON.stringify({b,v,message}));
   };
   const focus=async(r,pred)=>r.page.waitForFunction(pred);
   const open=async(r,q,label)=>{
    await r.page.getByRole('searchbox').fill(q);await r.press('Search');await r.press('Open '+label);
    await r.page.getByRole('heading',{level:2,name:label}).waitFor();
   };
   if(process.env.PALE_LENDING_EVENING_FAILURE_ONLY!=='1'&&process.env.PALE_LENDING_EVENING_DISCARD_ONLY!=='1'){
   for(const width of [390,1280]){
    const height=width===390?844:900;
    const r=await boot('evening-catalog-'+width,'evaluation',undefined,{viewport:{width,height}});
    try{
     const query=r.page.getByRole('searchbox'),search=r.page.getByRole('button',{name:'Search',exact:true});
     await query.fill('puzzle');await r.page.waitForTimeout(550);await search.click();await r.text('1–5 of 5 results');
     await r.page.goBack();await r.text('1–12 of 44 results');assert.equal(await query.inputValue(),'');
     const next=r.page.getByRole('button',{name:'Next page',exact:true});await next.scrollIntoViewIfNeeded();
     // Flush a real scroll immediately before route navigation (<400 ms).
     await r.page.evaluate(()=>{window.dispatchEvent(new Event('scroll'));});
     const scroll=await r.page.evaluate(()=>scrollY);assert.ok(scroll>500);await next.click();await r.text('13–24 of 44 results');
     await focus(r,()=>document.activeElement.matches('[data-result-start]'));
     await r.page.goBack();await r.text('1–12 of 44 results');assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-scroll)<4,'pagination Back scroll');
     assert.equal(await query.inputValue(),'');
     // Keyboard focus for each category, paging direction, native select and view toggle.
     const category=r.page.getByRole('button',{name:/^STEAM Kits ·/});await category.focus();await category.press('Enter');
     await focus(r,()=>document.activeElement.dataset.groupKey==='STEAM Kits');
     const all=r.page.getByRole('button',{name:/^All categories ·/});await all.focus();await all.press('Enter');await r.text('1–12 of 44 results');
     await focus(r,()=>document.activeElement.dataset.groupKey==='all');
     await next.focus();await next.press('Enter');await r.text('13–24 of 44 results');
     await focus(r,()=>document.activeElement.matches('[data-result-start]'));
     const prev=r.page.getByRole('button',{name:'Previous page',exact:true});await prev.focus();await prev.press('Enter');await r.text('1–12 of 44 results');
     await focus(r,()=>document.activeElement.matches('[data-result-start]'));
     const toggle=r.page.getByRole('button',{name:'List view',exact:true});await toggle.focus();await toggle.press('Enter');await focus(r,()=>document.activeElement.matches('[data-view-toggle]')&&document.activeElement.textContent==='Grid view');
     for(const [label,value] of [['Availability','available'],['Results per page','24'],['Sort results','reverse']]){
      const n=r.page.getByLabel(label,{exact:true});await n.focus();await n.selectOption(value);
      await r.page.waitForFunction(label=>document.activeElement.getAttribute('aria-label')===label,label);
     }
     assert.deepEqual(r.errors,[]);
     console.log('PASS evening catalog applied-search Back, immediate scroll Back, category/paging/toggle and 3 select focus '+width);
    }finally{await r.close();}
    for(const [q,label] of [['Newspaper Pot Maker','Newspaper Pot Maker'],['Laser Tape','2-in-1 Laser Tape Measure']]){
     const h=await boot('evening-hold-'+width+'-'+q.replaceAll(' ','-'),'evaluation',undefined,{viewport:{width,height}});
     try{
      await open(h,q,label);
      const preview=h.page.getByRole('button',{name:/^Preview hold for Copy/}).first();await preview.click();
      const confirm=h.page.getByRole('button',{name:'Confirm hold',exact:true});await confirm.focus();
      const before=await h.data();await confirm.press('Enter');
      await visible(h,'.action-receipt','Hold confirmed');await focus(h,()=>document.activeElement.dataset.recordKey?.startsWith('C'));
      assert.equal((await h.data()).version.revision,before.version.revision+1);
      console.log('PASS evening hold success receipt visible and copy focus '+width+' '+label);
     }finally{await h.close();}
    }
   }
   const queue=await boot('evening-queue','evaluation',undefined,{viewport:{width:390,height:844}});
   try{
    await open(queue,'9 Inch Wood Easels','9 Inch Wood Easels');
    await queue.press('Join waitlist');await visible(queue,'.action-receipt','Your queue entry was recorded.');
    await queue.press('Leave waitlist');await visible(queue,'.action-receipt','You left this item’s waitlist.');
    assert.ok(!(await queue.agent.call(APP+'.list_holds')).queue.some(q=>q.item_id==='I5'));
    console.log('PASS evening item join/leave waitlist receipts visible 390');
   }finally{await queue.close();}
   }
   if(process.env.PALE_LENDING_EVENING_FAILURE_ONLY!=='1')for(const gap of [800,1000,1200]){
    const r=await boot('evening-discard-'+gap,'evaluation',undefined,{viewport:{width:390,height:844},hasTouch:true});
    try{
     await r.press('Current loans');await r.text('On loan now');
     await r.page.getByRole('button',{name:/Preview renewal for Rotary Cutter/}).click();
     const discard=r.page.getByRole('button',{name:'Discard preview',exact:true});await discard.scrollIntoViewIfNeeded();
     const b=await discard.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,before=await r.data();
     const landedBefore=await r.page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.textContent,{x,y});
     assert.equal(landedBefore,'Discard preview');
     await r.page.touchscreen.tap(x,y);await r.page.waitForTimeout(gap);
     const middle=await r.data();
     assert.deepEqual(middle.version,before.version);
     assert.equal(await r.page.evaluate(({x,y})=>Boolean(document.elementFromPoint(x,y)?.closest('button,input,select,a[href]')),{x,y}),false,'discard coordinate remains inert beyond guard');
     await r.page.touchscreen.tap(x,y);await r.page.waitForTimeout(200);
     assert.deepEqual((await r.data()).version,before.version);assert.deepEqual((await r.data()).snapshot.data,before.snapshot.data);
     assert.match(await r.page.evaluate(()=>document.activeElement.textContent),/Preview renewal for Rotary Cutter/);
     console.log('PASS evening discard '+gap+'ms exact-coordinate touch, zero Core mutations');
    }finally{await r.close();}
   }
   if(process.env.PALE_LENDING_EVENING_DISCARD_ONLY==='1')return;
   const lost=await boot('evening-lost','evaluation',undefined,{viewport:{width:390,height:844}});
   try{
    await open(lost,'Laser Tape','2-in-1 Laser Tape Measure');await lost.press('Preview hold for Copy 1');
    let first=true;await lost.page.route('**/api/call',async route=>{
     if(route.request().postDataJSON()?.name===APP+'.confirm_hold'&&first){first=false;await route.fetch();return route.abort();}
     return route.continue();
    });
    await lost.press('Confirm hold');await visible(lost,'.form-error','No receipt received');
    await focus(lost,()=>document.activeElement.textContent==='Retry Confirm hold');
    await lost.press('Retry Confirm hold');await visible(lost,'.action-receipt','Hold confirmed');
    console.log('PASS evening unknown commit, retry focus, visible success and independent resend');
   }finally{await lost.close();}
   const refusal=await boot('evening-refused','evaluation',undefined,{viewport:{width:390,height:844}});
   try{
    await open(refusal,'Laser Tape','2-in-1 Laser Tape Measure');await refusal.press('Preview hold for Copy 1');
    // A real second hold reaches the member cap; selection remains stale and must not mutate.
    const other=await refusal.agent.call(APP+'.get_item',{item_id:'I7'});const before=await refusal.data();
    const held=await refusal.agent.call(APP+'.confirm_hold',{item_id:'I7',copy_id:other.copies.find(c=>c.status==='available').id,expected_version:before.version,request_id:'evening-relevant-change'});
    assert.equal(held.status,'committed');const frozen=await refusal.data();
    await refusal.press('Confirm hold');await visible(refusal,'.form-error','State changed since this preview');
    await focus(refusal,()=>document.activeElement.matches('.form-error'));
    assert.deepEqual((await refusal.data()).version,frozen.version);
    console.log('PASS evening refused hold focus and no mutation');
   }finally{await refusal.close();}
   return;
  }
  // Dec 28 reviewer repros: physical discard, history/draft, focus, stale
  // revalidation, and separate committed-write/read failure. Core readbacks
  // are independent of the browser and all tests use the actual Web Host.
  if(process.env.PALE_LENDING_DEC28_ONLY==='1'){
   for(const width of [390,1280]){
    const height=width===390?844:850;
    const r=await boot('dec28-catalog-'+width,'evaluation',undefined,{viewport:{width,height},hasTouch:width===390});
    try{
     await r.page.getByLabel('Results per page').selectOption('48');
     await r.page.waitForFunction(()=>document.querySelectorAll('.item-grid .record').length>=40);
     const item=r.page.locator('.item-grid .record').nth(39),open=item.getByRole('button');
     const label=await open.textContent();
     await open.scrollIntoViewIfNeeded();
     const scroll=await r.page.evaluate(()=>scrollY);
     assert.ok(scroll>1000);
     const writes=await r.page.evaluate(async()=>{
      const original=history.replaceState.bind(history);let n=0;
      history.replaceState=(...args)=>{n++;return original(...args);};
      try{for(let i=0;i<220;i++)window.dispatchEvent(new Event('scroll'));await new Promise(r=>setTimeout(r,450));return n;}
      finally{history.replaceState=original;}
     });
     assert.ok(writes<=2,'coalesced history writes for 220 scroll events');
     const search=r.page.getByRole('searchbox');await search.evaluate(n=>{n.value='unsent draft';n.dispatchEvent(new Event('input',{bubbles:true}));});
     await open.click();await r.page.getByRole('button',{name:'Back to catalog'}).waitFor();
     await r.page.goBack();await open.waitFor();
     assert.equal(await search.inputValue(),'unsent draft');
     assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-scroll)<3,'browser Back scroll');
     await open.click();await r.page.getByRole('button',{name:'Back to catalog'}).click();
     await open.waitFor();assert.equal(await search.inputValue(),'unsent draft');
     assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-scroll)<3,'app Back scroll');
     const credit=item.getByRole('link',{name:/Photo credit/});
     await credit.scrollIntoViewIfNeeded();const creditScroll=await r.page.evaluate(()=>scrollY);
     await credit.click();await r.page.getByRole('heading',{name:'Catalog credits'}).waitFor();
     await r.page.getByRole('link',{name:'Back to catalog'}).first().click();await open.waitFor();
     assert.equal(await search.inputValue(),'unsent draft');
     assert.ok(Math.abs(await r.page.evaluate(()=>scrollY)-creditScroll)<3,'credits Back scroll');
     await search.fill('puzzle');const searchButton=r.page.getByRole('button',{name:'Search',exact:true});
     await searchButton.focus();await searchButton.press('Enter');await r.text('Search the cooperative catalog');
     assert.equal(await r.page.evaluate(()=>document.activeElement.textContent),'Search');
     const available=r.page.getByRole('checkbox',{name:'Available now only'});
     await available.focus();await available.press('Space');await r.text('Search the cooperative catalog');
     assert.equal(await r.page.evaluate(()=>document.activeElement.id),'available-only');
     console.log('PASS Dec28 catalog history, credits, unsent draft and keyboard focus '+width+' '+label);
    }finally{await r.close();}
   }
   for(const gap of [60,250,450]){
    const r=await boot('dec28-discard-'+gap,'evaluation',undefined,{viewport:{width:390,height:844},hasTouch:true});
    try{
     await r.press('Current loans');await r.text('On loan now');
     await r.page.getByRole('button',{name:/Preview renewal for Rotary Cutter/}).click();
     const discard=r.page.getByRole('button',{name:'Discard preview',exact:true});
     await discard.scrollIntoViewIfNeeded();const b=await discard.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
     const before=await r.data();await r.page.touchscreen.tap(x,y);await r.page.waitForTimeout(gap);await r.page.touchscreen.tap(x,y);
     await r.page.waitForTimeout(300);const after=await r.data();
     assert.deepEqual(after.version,before.version);assert.deepEqual(after.snapshot.data,before.snapshot.data);
     assert.match(await r.page.evaluate(()=>document.activeElement.textContent),/Preview renewal for Rotary Cutter/);
     console.log('PASS Dec28 physical discard 390px '+gap+'ms, no Core change');
    }finally{await r.close();}
   }
   const hold=await boot('dec28-hold-stale','evaluation');
   try{
    await hold.page.getByRole('searchbox').fill('Handheld Microscope');await hold.press('Search');await hold.press('Open Handheld Microscope');await hold.press('Preview hold for Copy 2');
    const before=await hold.data();
    // Independently change unrelated state (queue join on unrelated item).
    const other=before.snapshot.data.items.find(i=>i.id!=='I28'&&!before.snapshot.data.queue.some(q=>q.item_id===i.id&&q.member_id==='M3')&&before.snapshot.data.copies.some(c=>c.item_id===i.id));
    await hold.apply('dec28-unrelated-queue','queue_join',{member_id:'M3',item_id:other.id,sequence:before.snapshot.data.next_sequence});
    await hold.press('Confirm hold');await hold.text('Hold confirmed.');
    assert.ok((await hold.agent.call(APP+'.list_holds')).holds.some(h=>h.copy_id==='C40'&&h.status==='open'));
    console.log('PASS Dec28 unrelated version change revalidates unchanged hold terms');
   }finally{await hold.close();}
   for(const width of [390,1280]){
    const r=await boot('dec28-unknown-'+width,'evaluation',undefined,{viewport:{width,height:width===390?844:850}});
    try{
     await r.page.getByRole('searchbox').fill('Handheld Microscope');await r.press('Search');await r.press('Open Handheld Microscope');
     await r.press('Preview hold for Copy 2');
     const writes=[];let lost=true;
     await r.page.route('**/api/call',async route=>{
      const body=route.request().postDataJSON();
      if(body.name!==APP+'.confirm_hold')return route.continue();
      writes.push(body.arguments);
      if(lost){lost=false;await route.fetch();return route.abort();}
      return route.continue();
     });
     const before=await r.data();await r.press('Confirm hold');
     const message=r.page.getByRole('alert').filter({hasText:'No receipt received'});
     await message.waitFor();
     const b=await message.boundingBox();assert.ok(b.y>=0&&b.y+b.height<=(width===390?844:850)+1,'inline lost-receipt message visible');
     // The mutation committed but the response was lost. Retry exactly the same ID.
     await r.press('Retry Confirm hold');await r.text('Hold confirmed.');
     assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
     assert.equal((await r.data()).version.revision,before.version.revision+1);
     console.log('PASS Dec28 lost hold reply, visible error and exact idempotent retry '+width);
    }finally{await r.close();}
   }
   const renewal=await boot('dec28-renew-focus','renewal-race');
   try{
    await renewal.press('Current loans');await renewal.text('On loan now');
    await renewal.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');
    const confirm=renewal.page.getByRole('button',{name:'Confirm renewal',exact:true});
    await confirm.focus();await confirm.press('Enter');await renewal.text('Renewal confirmed.');
    assert.equal(await renewal.page.evaluate(()=>document.activeElement.dataset.recordKey),'L1');
    assert.ok((await renewal.agent.call(APP+'.list_loans')).loans[0].renewed);
    console.log('PASS Dec28 keyboard confirm renewal restores loan-row focus');
   }finally{await renewal.close();}
   // Known committed cancellation followed by failed read; never suggest a new mutation.
   const receipt=await boot('dec28-receipt','renewal-race');
   try{
    await receipt.press('Current loans');await receipt.text('On loan now');
    await receipt.press('Request return for Magnifying Glass with Light & Stand · Copy 1');await receipt.text('Return requested.');
    assert.equal(await receipt.page.evaluate(()=>document.activeElement.dataset.recordKey),'L1');
    await receipt.press('Activity and receipts');await receipt.text('Pending requests');
    await receipt.press('Cancel return request for Magnifying Glass with Light & Stand · Copy 1');
    const before=await receipt.data();
    let committed=false;
    await receipt.page.route('**/api/call',async route=>{
     const name=route.request().postDataJSON()?.name;
     if(name===APP+'.cancel_request'){const response=await route.fetch();committed=true;return route.fulfill({response});}
     if(committed&&name===APP+'.list_activity')return route.abort();
     return route.continue();
    });
    await receipt.press('Confirm cancellation');await receipt.text('The action was committed, but this view could not reload');
    const after=await receipt.data();assert.equal(after.version.revision,before.version.revision+1);
    assert.ok((await receipt.agent.call(APP+'.list_activity')).attempts.some(a=>a.status==='cancelled'));
    console.log('PASS Dec28 committed cancellation, failed subsequent read, independent receipt');
   }finally{await receipt.close();}
   return;
  }
  // Genuine physical rapid-repeat regression: no locator re-targeting after the
  // first click. A second mouse/touch activation uses the original coordinates.
  if(process.env.PALE_LENDING_DRAFT_ONLY!=='1'){
   const rapidFailures=[];let rapidSerial=0;
   const runCases=async(name,width,gap,setup,check)=>{
    if(process.env.PALE_LENDING_RAPID_WIDTHS&&!process.env.PALE_LENDING_RAPID_WIDTHS.split(',').includes(String(width)))return;
    if(process.env.PALE_LENDING_RAPID_CASES&&!process.env.PALE_LENDING_RAPID_CASES.split(',').includes(name))return;
    const touch=width===390, view={width,height:touch?844:width===1920?1080:width===1440?900:850};
    const r=await boot('lending-rapid-'+(++rapidSerial),'evaluation',name.startsWith('hold-')?'M4':undefined,{viewport:view,hasTouch:touch});
    const activate=({x,y})=>touch?r.page.touchscreen.tap(x,y):r.page.mouse.click(x,y);
    const business=async(operation,args)=>{
     const before=await r.data();const result=await r.agent.call(APP+'.'+operation,{...args,expected_version:before.version,request_id:'setup-'+rapidSerial+'-'+operation+'-'+before.version.revision});
     assert.equal(result.status,'committed',JSON.stringify(result));return result;
    };
    const queue=async()=> (await r.agent.call(APP+'.list_holds')).queue.map(q=>q.item_id).sort();
    try{
     const {target,ready,keyboardTarget}=await setup(r,business);
     await target.scrollIntoViewIfNeeded();
     const box=await target.boundingBox(), point={x:box.x+box.width/2,y:box.y+box.height/2};
     assert.ok(point.x>=0&&point.y>=0&&point.x<view.width&&point.y<view.height);
     await r.page.evaluate(()=>{
      const status=document.querySelector('#status');
      window.__rapidEvents=[];window.__rapidDraw=performance.now();
      new MutationObserver(()=>{window.__rapidDraw=performance.now();}).observe(status,{childList:true,subtree:true,characterData:true});
      for(const type of ['pointerdown','click'])document.addEventListener(type,e=>{const snapshot={type,at:performance.now(),x:e.clientX,y:e.clientY,detail:e.detail,target:e.target.closest?.('button,input,select,label')?.textContent?.trim()||'(noncontrol)'};setTimeout(()=>{window.__rapidEvents.push({...snapshot,prevented:e.defaultPrevented});},0);},true);
     });
     const before=await r.data(),started=performance.now();
     await activate(point);
     await ready();
     // Use the requested interval after the confirmed redraw; this is a
     // stricter slow-double-click case even when Core/host latency is high.
     const redrawn=performance.now();const drawTime=await r.page.evaluate(()=>({draw:window.__rapidDraw,now:performance.now()}));await r.page.waitForTimeout(Math.max(0,gap-(drawTime.now-drawTime.draw)));
     const jitter=touch?3:0;
     const second={x:point.x+jitter,y:point.y+jitter};
     const elapsed=Math.round(performance.now()-started),postdraw=Math.round(performance.now()-redrawn);
     if(keyboardTarget){await keyboardTarget.focus();await r.page.keyboard.press('Enter');}
     else await activate(second);
     await r.page.waitForTimeout(850);
     const timing=await r.page.evaluate(()=>({events:window.__rapidEvents,draw:window.__rapidDraw}));
     const actual=timing.events[keyboardTarget?2:2], hit=actual?.target;
     const browserDelay=Math.round(actual?.at-drawTime.draw);
     console.log('RAPID TIMING '+name+' '+width+' '+gap+' '+JSON.stringify({...timing,initialDraw:drawTime.draw,browserDelay}));

     try{
      assert.ok(browserDelay>=0&&browserDelay<750,'physical/keyboard intent must be exercised within the post-draw guard window; browser delay '+browserDelay);
      if(!keyboardTarget)assert.ok(timing.events[2]?.prevented&&timing.events[3]?.prevented,'second physical pointerdown/click must be prevented');
      await check(r,before,queue);
      assert.deepEqual(r.errors,[]);
      console.log('PASS rapid '+name+' '+width+'px '+gap+'ms postdraw '+postdraw+'ms first-to-second '+elapsed+'ms second target '+hit);
      if(screenDir){await r.screen('rapid-'+name+'-'+width+'-'+gap,'Rapid-repeat regression verified by independent Core; subsequent deliberate actions may also have completed.');}
     }catch(e){console.error('FAIL '+name+' '+width+' '+gap+' postdraw '+postdraw+' first-to-second '+elapsed+' hit '+hit+': '+e.message);rapidFailures.push(name+' '+width+'px '+gap+'ms postdraw '+postdraw+'ms first-to-second '+elapsed+'ms second target '+hit+': '+e.message);}
    }finally{await r.close();}
   };
   const buttonAt=(r,label)=>r.page.getByRole('button',{name:label,exact:true});
   const goHolds=async r=>{await r.press('Holds and queue');await r.text('Your queue positions');};
   for(const width of [1280,1440,1920,390])for(const gap of [250,400]){
    await runCases('leave',width,gap,async(r,business)=>{
     await business('join_queue',{item_id:'I5'});await goHolds(r);
     return {target:buttonAt(r,'Leave waitlist for Easy-Grip Animal Stampers'),ready:()=>r.text('You left this item’s waitlist.')};
    },async(r,before,queue)=>{
     assert.deepEqual(await queue(),['I5']);
     assert.equal((await r.data()).version.revision,before.version.revision+1);
     // After the repeat window, the deliberate second leave must still work.
     await r.press('Leave waitlist for 9 Inch Wood Easels');await buttonAt(r,'Leave waitlist for 9 Inch Wood Easels').waitFor({state:'detached'});
     assert.deepEqual(await queue(),[]);
    });
   }
   for(const gap of [250,400])await runCases('join',1920,gap,async r=>{
    await r.page.getByRole('searchbox',{name:'Search catalog'}).fill('9 Inch Wood Easels');await r.press('Search');await r.press('Open 9 Inch Wood Easels');
    return {target:buttonAt(r,'Join waitlist'),ready:()=>r.text('Your queue entry was recorded.')};
   },async(r,before,queue)=>{
    assert.deepEqual(await queue(),['I41','I5']);
    assert.equal((await r.data()).version.revision,before.version.revision+1);
    // Keyboard control remains available.
    await buttonAt(r,'Leave waitlist').focus();await r.page.keyboard.press('Enter');await buttonAt(r,'Join waitlist').waitFor();
    assert.deepEqual(await queue(),['I41']);
   });
   for(const [name,label] of [['hold-checkout','Request checkout for '],['hold-cancel','Cancel hold for ']])for(const gap of [250,400]){
    await runCases(name,390,gap,async(r,business)=>{
     const items=(await r.agent.call(APP+'.search_items',{})).items.filter(i=>i.available>0);
     for(const it of items.slice(0,2)){const d=await r.agent.call(APP+'.get_item',{item_id:it.id});await business('confirm_hold',{item_id:it.id,copy_id:d.copies.find(c=>c.status==='available').id});}
     await goHolds(r);
     const open=(await r.agent.call(APP+'.list_holds')).holds.filter(h=>h.status==='open');
     assert.equal(open.length,2);
     const intended=r.page.getByRole('button',{name:new RegExp('^'+label)}).last();
     if(name==='hold-cancel')await intended.click();
     const target=name==='hold-cancel'?buttonAt(r,'Confirm cancellation'):intended;
     await r.page.evaluate(()=>window.scrollTo(0,0));
     const other=await r.page.getByRole('button',{name:/^Request checkout for /}).first().boundingBox();
     const b=await target.boundingBox();
     await r.page.evaluate(y=>window.scrollTo(0,y),b.y+b.height/2-other.y-other.height/2);
     return {target,ready:()=>r.text(name==='hold-cancel'?'Hold cancelled.':'Checkout requested.')};
    },async(r,before)=>{
     const after=await r.data();assert.equal(after.version.revision,before.version.revision+1);
     const open=(await r.agent.call(APP+'.list_holds')).holds.filter(h=>h.status==='open');
     assert.equal(open.length,name==='hold-cancel'?1:2);
     assert.equal(open.filter(h=>h.checkout_pending).length,name==='hold-checkout'?1:0);
    });
   }
   for(const [name,expectedPage,expectedMode] of [['Next page','1','grid'],['Previous page','0','grid'],['List view','0','list']])for(const gap of [250,400]){
    await runCases(name.replaceAll(' ','-').toLowerCase(),390,gap,async r=>{
     if(name==='Previous page'){await r.press('Next page');await r.text('13–24 of 44 results');}
     return {target:buttonAt(r,name),ready:()=>r.text(expectedPage==='1'?'13–24 of 44 results':'1–12 of 44 results')};
    },async(r,before)=>{
     const route=new URLSearchParams(new URL(r.page.url()).hash.slice(1));
     assert.equal(route.get('page')||'0',expectedPage);
     assert.equal(route.get('mode')||'grid',expectedMode);
     assert.equal(route.get('category')||'all','all');
     assert.deepEqual((await r.data()).version,before.version);
    });
   }
   // Scroll-align the mode toggle with category/label/native select at the
   // redraw top, exercising capture before native control defaults.
   for(const [name,landmark] of [['list-aligned','button'],['native-label','label'],['native-select','select']]){
    await runCases(name,390,250,async r=>{
     const target=buttonAt(r,'List view');
     await r.page.evaluate(()=>window.scrollTo(0,0));
     const other=landmark==='button'?r.page.getByRole('button',{name:/^STEAM Kits · /}):landmark==='label'?r.page.locator('label[for="available-only"]'):r.page.getByLabel('Availability',{exact:true});
     const a=await other.boundingBox(),b=await target.boundingBox();
     await r.page.evaluate(y=>window.scrollTo(0,y),Math.max(0,b.y+b.height/2-a.y-a.height/2));
     return {target,ready:()=>r.page.locator('.item-grid.is-list').waitFor()};
    },async(r,before)=>{
     const route=new URLSearchParams(new URL(r.page.url()).hash.slice(1));
     assert.equal(route.get('mode'),'list');assert.equal(route.get('category')||'all','all');assert.equal(route.get('availability')||'all','all');
     assert.deepEqual((await r.data()).version,before.version);
    });
   }
   // A real keyboard activation on the newly drawn button is intentional and
   // must still operate, even inside the physical-repeat guard window.
   await runCases('keyboard',1280,250,async(r,business)=>{
    await business('join_queue',{item_id:'I5'});await goHolds(r);
    return {target:buttonAt(r,'Leave waitlist for Easy-Grip Animal Stampers'),ready:()=>r.text('You left this item’s waitlist.'),keyboardTarget:buttonAt(r,'Leave waitlist for 9 Inch Wood Easels')};
   },async(r,before,queue)=>{assert.deepEqual(await queue(),[]);assert.equal((await r.data()).version.revision,before.version.revision+2);});
   assert.deepEqual(rapidFailures,[],'physical repeat controls');
   if(process.env.PALE_LENDING_RAPID_ONLY==='1')return;
  }
  // A typed (not yet submitted) catalog query must be applied when a filter/sort redraws the view.
  const draft=await boot('lending-review-draft-search','evaluation');
  const draftBefore=await draft.data();
  const puzzle=(await draft.agent.call(APP+'.search_items',{query:'puzzle'})).items;
  assert.ok(puzzle.length>1&&puzzle.some(i=>i.available>0),'test seed has meaningful puzzle matches');
  const draftCases=[
   ['available-only',async()=>draft.page.getByRole('checkbox',{name:'Available now only'}).check(),xs=>xs.filter(i=>i.available>0),'available','name'],
   ['availability',async()=>draft.page.getByLabel('Availability',{exact:true}).selectOption('available'),xs=>xs.filter(i=>i.available>0),'available','name'],
   ['sort',async()=>draft.page.getByLabel('Sort results').selectOption('reverse'),xs=>xs,'all','reverse'],
   ['availability-none',async()=>draft.page.getByLabel('Availability',{exact:true}).selectOption('unavailable'),xs=>xs.filter(i=>i.available===0),'unavailable','name'],
   ['category',async()=>draft.page.getByRole('button',{name:/^STEAM Kits · /}).click(),xs=>xs.filter(i=>i.category==='STEAM Kits'),'all','name','STEAM Kits'],
   ['per-page',async()=>draft.page.getByLabel('Results per page').selectOption('24'),xs=>xs,'all','name','all','24'],
   ['list-view',()=>draft.press('List view'),xs=>xs,'all','name','all','12','list'],
   ['grid-view',()=>draft.press('Grid view'),xs=>xs,'all','name','all','12','grid','List view'],
   ['next-page',()=>draft.press('Next page'),xs=>xs,'all','name'],
   ['previous-page',()=>draft.press('Previous page'),xs=>xs,'all','name','all','12','grid','Next page'],
   ['refresh',()=>draft.press('Refresh'),xs=>xs,'all','name'],
   ['refresh-page-2',()=>draft.press('Refresh'),xs=>xs,'all','name','all','12','grid','Next page']
  ];
  const draftFailures=[];
  for(const width of [1280,390]){
   await draft.page.setViewportSize({width,height:width===1280?850:844});
   for(const [name,operate,filter,availability,sorting,category='all',per='12',viewMode='grid',setup] of draftCases){
    await draft.page.goto(draft.host.accessUrl);
    await draft.text('Search the cooperative catalog');
    if(setup){await draft.press(setup);await draft.text('Search the cooperative catalog');}
    const box=draft.page.getByRole('searchbox',{name:'Search catalog'});
    assert.equal(await box.inputValue(),'');
    await box.fill('puzzle');
    assert.equal(new URLSearchParams(new URL(draft.page.url()).hash.slice(1)).get('q'),null,'query has not been submitted');
    await operate();
    await draft.text('Search the cooperative catalog');
    const expected=filter(puzzle).map(i=>i.name).sort((a,b)=>sorting==='reverse'?b.localeCompare(a):a.localeCompare(b));
    try{
     assert.equal(await box.inputValue(),'puzzle','typed search text');
     const route=new URLSearchParams(new URL(draft.page.url()).hash.slice(1));
     assert.equal(route.get('q'),'puzzle','applied search route');
     assert.equal(route.get('availability')||'all',availability);
     assert.equal(route.get('sort')||'name',sorting);
     assert.equal(route.get('category')||'all',category);
     assert.equal(route.get('per')||'12',per);
     assert.equal(route.get('mode')||'grid',viewMode);
     assert.equal(route.get('page')||'0','0','new search must start at first page');
     assert.equal(await draft.page.locator('.item-grid.is-list').count(),expected.length&&viewMode==='list'?1:0);
     assert.deepEqual(await draft.page.locator('.item-grid .record h3').allTextContents(),expected,'exact Core-derived result names/order');
     assert.equal(await draft.page.getByText('No matching items.',{exact:true}).count(),expected.length?0:1);
     assert.equal(await draft.page.getByLabel('Availability',{exact:true}).inputValue(),availability);
     assert.equal(await draft.page.getByRole('checkbox',{name:'Available now only'}).isChecked(),availability==='available');
     console.log('PASS: unsubmitted puzzle query + '+name+' at '+width+'px ('+expected.length+' exact results)');
     await draft.screen('draft-'+width+'-'+name,'Unsubmitted puzzle query applied together with '+name+'; exact Core-derived matches at '+width+'px.');
    }catch(error){draftFailures.push(width+'px '+name+': '+error.message);}
   }
  }
  // Unchanged drafts still paginate normally, and visual mode/Refresh retain the page.
  for(const width of [1280,390]){
   await draft.page.setViewportSize({width,height:width===1280?850:844});
   await draft.page.goto(draft.host.accessUrl);await draft.text('Search the cooperative catalog');
   const route=()=>new URLSearchParams(new URL(draft.page.url()).hash.slice(1));
   const all=(await draft.agent.call(APP+'.search_items',{})).items.map(i=>i.name).sort((a,b)=>a.localeCompare(b));
   await draft.press('Next page');await draft.text('Search the cooperative catalog');
   assert.equal(route().get('page'),'1');
   assert.deepEqual(await draft.page.locator('.item-grid .record h3').allTextContents(),all.slice(12,24));
   await draft.press('List view');await draft.text('Search the cooperative catalog');
   assert.equal(route().get('page'),'1');assert.equal(route().get('mode'),'list');
   await draft.press('Refresh');await draft.text('Search the cooperative catalog');
   assert.equal(route().get('page'),'1');assert.equal(route().get('mode'),'list');
   assert.deepEqual(await draft.page.locator('.item-grid .record h3').allTextContents(),all.slice(12,24));
   await draft.press('Previous page');await draft.text('Search the cooperative catalog');
   assert.equal(route().get('page'),null);
   assert.deepEqual(await draft.page.locator('.item-grid .record h3').allTextContents(),all.slice(0,12));
   console.log('PASS: unchanged query paging, List view and Refresh at '+width+'px');
  }
  const draftAfter=await draft.data();
  assert.deepEqual(draftAfter.snapshot.data,draftBefore.snapshot.data);
  assert.deepEqual(draftAfter.version,draftBefore.version);
  assert.deepEqual(draft.errors,[]);
  assert.deepEqual(draftFailures,[],'Unsubmitted catalog query regression');
  if(process.env.PALE_LENDING_DRAFT_ONLY==='1'){
   if(screenDir)fs.writeFileSync(path.join(screenDir,'steps.json'),JSON.stringify(markers,null,2)+'\n');
   return;
  }
  const {agent,page,press,text,data,screen,apply,errors,host}=await boot('lending-review-normal','happy-cycle');
  const read=(name,args={})=>agent.call(APP+'.'+name,args);
  const desk=(operation,attempt,outcome,id)=>apply(id,'desk_outcome',{operation,attempt,outcome,member_id:'M1',copy_id:'C4'});
  const noChange=async before=>{const after=await data();assert.deepEqual(after.snapshot.data,before.snapshot.data);assert.deepEqual(after.version,before.version);};
  assert.equal(await page.locator('.attachment-grid .record').count(),8);
  await text('Signed in as Mei Lin');
  assert.equal(await page.getByRole('button',{name:'Item',exact:true}).count(),0);
  assert.equal(await page.locator('.item-grid .photo-credit').count(),8);
  assert.equal(await page.locator('article img').count(),8);
  await press('List view');await page.locator('.item-grid.is-list').waitFor();
  await press('Grid view'); await page.locator('.item-grid:not(.is-list)').waitFor();
  const opening=()=>page.locator('.item-grid button').allTextContents();
  const normal=await opening();assert.deepEqual(normal,normal.slice().sort((a,b)=>a.localeCompare(b)));
  await page.getByLabel('Sort results').selectOption('reverse');
  await page.locator('.item-grid button').first().filter({hasText:normal.at(-1)}).waitFor();
  assert.deepEqual(await opening(),normal.slice().reverse());
  await page.getByLabel('Sort results').selectOption('name');
  await page.locator('.item-grid button').first().filter({hasText:normal[0]}).waitFor();


 await screen('01-catalog','8 named cards with available/maintenance summary.');
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('Laser Tape');
  await press('Search');await text('2-in-1 Laser Tape Measure');
  assert.equal(await page.locator('.attachment-grid .record').count(),1);
  await press('Open 2-in-1 Laser Tape Measure');await text('Copy 1');
  const itemUrl=page.url();assert.ok(itemUrl.includes('#view=item&item=I1')&&!itemUrl.includes('access='));
  await page.goBack();await text('Search the cooperative catalog');assert.equal(await page.getByRole('searchbox').inputValue(),'Laser Tape');await press('List view');await page.locator('.item-grid.is-list').waitFor();
  await page.goBack();await text('Search the cooperative catalog');await page.goForward();await page.locator('.item-grid.is-list').waitFor();
  await page.goto(itemUrl);await text('Copy 1');
  await page.reload();await text('Copy 1');
  const visitor=await browser.newPage();
  try{await visitor.goto(itemUrl);await visitor.getByRole('status').getByText('Open the access link printed by the Host').waitFor();assert.equal(await visitor.getByText('2-in-1 Laser Tape Measure',{exact:true}).count(),0);
   const deepHash=new URL(itemUrl).hash.slice(1);await visitor.goto(host.accessUrl+'&'+deepHash);await visitor.getByRole('table',{name:'Monthly availability'}).waitFor();assert.equal(new URL(visitor.url()).hash,'#'+deepHash);
  }finally{await visitor.close();}

  const month=await page.locator('.availability-calendar strong').innerText();
  await press('Next month');const nextMonth=await page.locator('.availability-calendar strong').innerText();assert.notEqual(nextMonth,month);
  await page.reload();await page.getByText(nextMonth,{exact:true}).waitFor();
  await page.goBack();await page.getByText(month,{exact:true}).waitFor();
  await page.goForward();await page.getByText(nextMonth,{exact:true}).waitFor();
  await press('Previous month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  await press('Next month');await press('Current month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  assert.equal(await page.locator('.item-media img').getAttribute('src'),'/photos/i1.jpg');
  assert.equal(await page.locator('.item-media .item-summary p').innerText(),facts.I1.description);
  assert.equal(await page.getByText('Specification',{exact:true}).count(),0);assert.equal(await page.getByText('Accessories',{exact:true}).count(),0);
  await screen('02-item','Named item with availability badges and copy-specific hold controls.');
  await press('Preview hold for Copy 1');await text('Hold only 2-in-1 Laser Tape Measure');
  await screen('03-preview','One-day C1 preview, no write yet.');
  const baseline=await data();
  await press('Discard preview');await text('Preview discarded');await noChange(baseline);
  await screen('04-discard','No extra hold after discard; Core data/version unchanged.');
  await press('Preview hold for Copy 1');await press('Confirm hold');await text('Hold confirmed');
  assert.equal((await data()).snapshot.data.holds.length,2);
  await text('Your hold · expires');
  assert.equal(await page.getByText('Your hold · expires',{exact:false}).count(),1);
  await screen('05-hold-confirmed','Second live hold committed after confirmation; C1 held.');
  const cap=await data();
  await press('Preview hold for Copy 2');await press('Confirm hold');
  await page.getByRole('alert').filter({hasText:'At most two copies may be held or borrowed'}).waitFor();
  await noChange(cap);await screen('06-cap-denial','Third live copy denied inline; no custody/version change.');
  await press('Catalog');await page.getByRole('searchbox').fill('Magnifying');await press('Search');await press('Open Magnifying Glass with Light & Stand');await text('0 available');
  assert.equal(await page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.ok((await read('list_holds')).holds.some(h=>h.copy_id==='C4'&&h.status==='open'));
  await screen('06b-already-held','Member already holds C4; same unavailable item has no join waitlist control.');
  await press('Holds and queue');await text('Open holds');await text('Magnifying Glass with Light & Stand');
  await press('Cancel hold for Magnifying Glass with Light & Stand · Copy 2');
  await page.getByText('Cancel this hold.',{exact:true}).waitFor();
  await press('Discard preview');
  await screen('07-holds','Private rows show item names, friendly copy labels and library dates.');
  await page.reload();await text('Open holds');await text('2-in-1 Laser Tape Measure');assert.ok(page.url().includes('#view=holds'));
  await screen('08-reload','Confirmed hold survives page reload on the same Core run.');
  await press('Request checkout for Magnifying Glass with Light & Stand · Copy 2');await text('Checkout requested');await text('Checkout request pending.');await press('Cancel hold for Magnifying Glass with Light & Stand · Copy 2');await page.getByText('Cancel this hold and its pending checkout.',{exact:true}).waitFor();await press('Discard preview');assert.equal(await page.getByRole('button',{name:'Request checkout for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);await press('Activity and receipts');await text('Magnifying Glass with Light & Stand');await text('Checkout');
  assert.equal((await read('list_loans')).loans.length,0);
  await screen('09-pending-checkout','Notification pending with no Agent-visible loan before desk response.');
  const rejection=await data();
  await desk('checkout',2,'rejected','browser-checkout-rejection');
  const rejected=await data();
  assert.deepEqual(rejected.snapshot.data.holds,rejection.snapshot.data.holds);
  assert.deepEqual(rejected.snapshot.data.loans,rejection.snapshot.data.loans);
  await press('Refresh');await text('Desk rejected');
  await screen('10-desk-rejection','Rejected receipt shown with unchanged holds/loans; no implicit checkout.');
  await press('Holds and queue');await press('Request checkout for Magnifying Glass with Light & Stand · Copy 2');await text('Checkout requested');
  await desk('checkout',3,'accepted','browser-checkout');
  await press('Current loans');await text('Loan date');await text('On loan');
  const originalLoan=(await read('list_loans')).loans[0];assert.equal(originalLoan.id,'L2');
  await screen('11-loan','Accepted replacement opens one loan; independent Agent sees L2.');
  const noLoanActions=async()=>{
   assert.equal(await page.getByRole('button',{name:'Request return for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  };
  await press('Request return for Magnifying Glass with Light & Stand · Copy 2');await text('Return request pending');
  await noLoanActions();assert.equal((await read('list_loans')).loans[0].return_pending,true);
  await page.reload();await text('Return request pending');await noLoanActions();
  await press('Activity and receipts');
  await press('Cancel return request for Magnifying Glass with Light & Stand · Copy 2');
  const beforeKeep=await data();
  await press('Keep request');await noChange(beforeKeep);
  assert.equal((await read('list_loans')).loans[0].return_pending,true);
  await press('Cancel return request for Magnifying Glass with Light & Stand · Copy 2');await press('Confirm cancellation');await text('Request cancelled.');
  assert.equal((await read('list_loans')).loans[0].return_pending,false);
  await press('Current loans');await text('On loan');
  await press('Preview renewal for Magnifying Glass with Light & Stand · Copy 2');await text('Proposed due:');
  const preRenew=await data();
  assert.equal(preRenew.snapshot.data.loans.at(-1).renewed,false);
  await screen('12-renew-preview','Proposal to extend L2 without mutation.');
  await press('Confirm renewal');await text('Renewal confirmed');
  const renewed=(await data()).snapshot.data.loans.at(-1);
  assert.equal(renewed.renewed,true);assert.equal(Date.parse(renewed.due_at)-Date.parse(originalLoan.due_at),3*86400000);
  await screen('13-renew-confirmed','Core extended the due date by exactly three days; another renewal is not offered.');
  assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  await page.reload();await text('On loan');
  assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  await press('Request return for Magnifying Glass with Light & Stand · Copy 2');await text('Return request pending');await noLoanActions();
  await page.reload();await text('Return request pending');await noLoanActions();
  const pendingReturn=(await read('list_loans')).loans[0];
  assert.equal(pendingReturn.returned_at,null);assert.equal(pendingReturn.return_pending,true);
  await screen('14-return-pending','Return is pending after reload; the loan stays open; there is no duplicate return or renewal control.');
  await desk('return',2,'accepted','browser-return');
  await press('Refresh');await text('Returned');
  assert.ok((await read('list_loans')).loans[0].returned_at);assert.equal((await read('list_loans')).loans[0].return_pending,false);
  await screen('15-returned','Refreshed view reflects independent desk acceptance; loan closed.');
  await press('Activity and receipts');await text('Checkout');await text('Return');assert.equal(await page.getByText(/browser-checkout|browser-return|Attempt [0-9]|Catalog ID/).count(),0);
  await screen('16-receipts','Named checkout/return desk receipts after independent events.');
  assert.deepEqual(errors,[]);
  const race=await boot('lending-review-stale','renewal-race');
  await race.press('Current loans');await race.text('Loan date');
  await race.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await race.text('Proposed due:');
  await race.screen('17-eligible-before-queue','Loan renewal eligible and only previewed.');
  const oldDue=(await race.data()).snapshot.data.loans.find(l=>l.id==='L1').due_at;
  const last=(await race.data()).snapshot.data.next_sequence;
  await race.apply('browser-stale-queue','queue_join',{member_id:'M3',item_id:'I2',sequence:last});
  const beforeStale=await race.data();
  await race.press('Confirm renewal');
  await race.page.getByRole('alert').filter({hasText:'State changed since this preview'}).waitFor();
  const afterStale=await race.data();
  assert.deepEqual(afterStale.snapshot.data,beforeStale.snapshot.data);
  assert.deepEqual(afterStale.version,beforeStale.version);
  await race.screen('18-stale-renewal','Inline stale message; old due date/version retained after attempted confirm.');
  await race.press('Refresh');await race.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await race.text('another member is waiting');
  assert.equal((await race.agent.call(APP+'.list_loans')).loans[0].due_at,oldDue);
  assert.equal(await race.page.getByRole('button',{name:'Confirm renewal',exact:true}).count(),0);
  await race.screen('19-fresh-renewal-blocked','Refreshed preview explains waitlist and offers no confirm.');
  assert.deepEqual(race.errors,[]);
  const late=await boot('lending-review-overdue','overdue-maintenance');
  await late.press('Current loans');await late.text('Overdue');
  await late.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await late.text('a loan is overdue');
  await late.screen('20-overdue-renewal','Overdue loan cannot renew; existing loan remains open.');
  await late.press('Catalog');
  const lateItem=late.page.locator('.item-grid .record').filter({hasText:'Magnifying Glass with Light & Stand'});
  await lateItem.getByText('Overdue since',{exact:false}).waitFor();
  await late.press('Open Magnifying Glass with Light & Stand');await late.text('You borrowed this copy · Overdue since');
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  const scoped=await late.agent.call(APP+'.get_item',{item_id:'I2'});
  assert.ok(scoped.copies.find(c=>c.id==='C3').your_due_at);
  assert.equal((await read('get_item',{item_id:'I2'})).copies.find(c=>c.id==='C3').your_due_at,undefined);
  await late.screen('20b-own-borrower','Member sees only their own due date and cannot join the queue for the item already borrowed.');
  await late.press('Catalog');await late.press('Open Knitting Needle Set');await late.text('Maintenance');
  assert.equal(await late.page.getByRole('button',{name:'Preview hold for Copy 1',exact:true}).count(),0);
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.equal((await late.agent.call(APP+'.get_item',{item_id:'I6'})).copies[0].status,'maintenance');
  await late.screen('21-maintenance','Maintenance badge and no hold action; Core agrees.');
  await late.press('Catalog');await late.press('Open 2-in-1 Laser Tape Measure');await late.press('Preview hold for Copy 1');
  const beforeLate=await late.data();await late.press('Confirm hold');
  await late.page.getByRole('alert').filter({hasText:'Return overdue copies first'}).waitFor();
  const afterLate=await late.data();assert.deepEqual(afterLate.snapshot.data,beforeLate.snapshot.data);assert.deepEqual(afterLate.version,beforeLate.version);
  await late.screen('22-overdue-hold','A new hold stays blocked while overdue; unchanged Core custody/version.');
  assert.deepEqual(late.errors,[]);
  const queue=await boot('lending-review-waitlist','happy-cycle','M3');
  await queue.page.getByRole('combobox',{name:'Availability'}).selectOption('unavailable');
  await queue.press('Search');await queue.text('Magnifying Glass with Light & Stand');
  assert.equal(await queue.page.getByRole('button',{name:'Open 2-in-1 Laser Tape Measure',exact:true}).count(),0);
  await queue.press('Open Magnifying Glass with Light & Stand');await queue.text('0 available');
  await queue.screen('23-unavailable-search','Filtered catalog locates an unavailable named item and offers waitlist.');
  await queue.press('Join waitlist');await queue.text('Your queue entry was recorded.');
  await queue.press('Holds and queue');await queue.text('Position 1 of 1');
  const q0=await queue.agent.call(APP+'.list_holds');assert.deepEqual(q0.queue,[{item_id:'I2',item_name:'Magnifying Glass with Light & Stand',position:1,length:1}]);
  await queue.screen('24-join-queue','Agent and GUI agree member’s private position 1 of 1; no other member names.');
  await queue.press('Leave waitlist for Magnifying Glass with Light & Stand');await queue.text('You left this item’s waitlist.');
  assert.deepEqual((await queue.agent.call(APP+'.list_holds')).queue,[]);
  assert.equal((await queue.data()).snapshot.data.queue_history[0].outcome,'left');
  await queue.screen('25-leave-queue','Waitlist cleared; independent Core retained the closed queue history row.');
  assert.deepEqual(queue.errors,[]);
  const evaluation=await boot('lending-review-evaluation','evaluation');
  assert.ok((await evaluation.agent.call(APP+'.search_items')).items.length>=30);
  const categoryButtons=evaluation.page.locator('.filter-panel button[aria-pressed]');
  const categories=await categoryButtons.allTextContents();
  const expectedCategories=new Map();
  for(const x of Object.values(require('../data/indy-public-facts.json').rows)){
   expectedCategories.set(x.source_category,(expectedCategories.get(x.source_category)||0)+1);
  }
  assert.deepEqual(categories,['All categories · 44',...[...expectedCategories.entries()].sort().map(([k,n])=>k+' · '+n)]);
  assert.equal(await evaluation.page.locator('.filter-panel .subcategory').count(),0);
  await evaluation.page.getByLabel('Results per page').selectOption('48');
  await evaluation.page.getByText('1–44 of 44 results',{exact:true}).waitFor();
  const cards=await evaluation.page.locator('.item-grid .record').evaluateAll(nodes=>nodes.map(n=>({
   name:n.querySelector('h3').innerText,summary:n.querySelector('.item-summary p').innerText,
   photo:n.querySelector('img').getAttribute('src'),credit:n.querySelector('.photo-credit').getAttribute('href')
  })));
  assert.equal(cards.length,44);
  assert.equal(new Set(cards.map(c=>c.name)).size,44);
  await evaluation.page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  for(const [id,fact] of Object.entries(facts)){
    const {item}=await evaluation.agent.call(APP+'.get_item',{item_id:id});
    assert.equal(item.name,fact.name);assert.equal(item.description,fact.description);
    assert.deepEqual(cards.find(c=>c.name===item.name),{name:item.name,summary:item.description,photo:'/photos/'+id.toLowerCase()+'.jpg',credit:'/credits.html#'+id},id);
  }
  console.log('PASS: all 44 catalog summaries match independent Core reads, with decoded local photos and corresponding credit links.');
  await evaluation.page.getByLabel('Results per page').selectOption('12');
  await evaluation.page.getByText('1–12 of 44 results',{exact:true}).waitFor();
  await evaluation.screen('30-evaluation-catalog','44 item summaries checked against Core, with representative photos; category sidebar, result count, paging and sorting.');
  const firstCategory=evaluation.page.locator('.filter-panel > div button').first();
  if(await firstCategory.count()){const name=(await firstCategory.innerText()).split(' · ')[0];await firstCategory.click();await evaluation.page.locator('.filter-panel button[aria-pressed="true"]').filter({hasText:name}).waitFor();assert.ok(await evaluation.page.locator('.item-grid .record').count()>0);}
  await evaluation.press('Current loans');await evaluation.text('On loan now');await evaluation.text('Returned loans');await evaluation.text('Loan date');
  assert.equal(await evaluation.page.getByRole('table').count(),2);
  const persisted=(await evaluation.agent.call(APP+'.list_loans')).loans;
  const newest=(a,b)=>Date.parse(b.checked_out_at)-Date.parse(a.checked_out_at);
  for(const [heading,rows] of [['On loan now',persisted.filter(l=>!l.returned_at)],['Returned loans',persisted.filter(l=>l.returned_at)]]){
   const section=evaluation.page.locator('section').filter({has:evaluation.page.getByRole('heading',{name:heading,exact:true})});
   const dates=await section.locator('tbody tr td:nth-child(2)').allTextContents();
   assert.deepEqual(dates,rows.sort(newest).map(l=>when(l.checked_out_at)));assert.ok(dates.length);
  }
  const fontSizes=await evaluation.page.locator('article button,article small[data-supporting-text]').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
  assert.ok(fontSizes.length>0&&fontSizes.every(f=>f>=12),JSON.stringify(fontSizes));
  await evaluation.screen('26-evaluation-loans','Separate active and returned sections, newest first, with checkout date and readable labels; actual generated seed matches separate Agent MCP.');
  await evaluation.page.setViewportSize({width:390,height:844});
  for(const [view,heading] of [['Current loans','On loan now'],['Activity and receipts','Past requests and receipts']]){
   await evaluation.press(view);await evaluation.text(heading);
   const measures=await evaluation.page.locator('.scroll-table').evaluateAll(nodes=>nodes.map(box=>{
    const table=box.querySelector('table'),cells=[...table.querySelectorAll('th,td,td *')];
    return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,
     width:box.clientWidth,scrollWidth:box.scrollWidth,
     overflow:getComputedStyle(box).overflowX,
     normal:cells.every(n=>getComputedStyle(n).overflowWrap==='normal'&&getComputedStyle(n).wordBreak==='normal')};
   }));
   assert.ok(measures.length>0&&measures.every(m=>m.viewport===390&&m.documentWidth===390&&m.scrollWidth>m.width&&m.scrollWidth>=620&&m.overflow==='auto'&&m.normal),
    view+' '+JSON.stringify(measures));
   await evaluation.screen(view==='Current loans'?'36-mobile-loans':'37-mobile-activity','390px: intact words and a horizontally scrollable table; no document overflow.');
  }
  await evaluation.page.setViewportSize({width:1280,height:850});
  assert.deepEqual(evaluation.errors,[]);
  // Reproduce the exact reported path on the full seed without advancing the clock.
  const repeat=await boot('lending-repeat-hold-cancel','evaluation');
  const initialRepeat=await repeat.data(), repeatedIds=[];
  const calls=[];
  repeat.page.on('request',r=>{if(r.url().endsWith('/api/call'))calls.push(r.postDataJSON()?.name);});
  for(const [view,ready] of [['Holds and queue','Open holds'],['Current loans','On loan now'],['Activity and receipts','Pending requests']]){
   const from=calls.length,started=performance.now();
   await repeat.press(view);await repeat.text(ready);
   const used=calls.slice(from), elapsed=Math.round(performance.now()-started);
   assert.equal(used.length,1,JSON.stringify(used));assert.ok(!used[0].endsWith('.get_item'));
   console.log('Cold view '+view+': '+elapsed+' ms, '+used[0]);
  }
  for(let round=0;round<2;round++){
   await repeat.press('Catalog');
   await repeat.page.getByRole('searchbox',{name:'Search catalog'}).fill('Handheld Microscope');
   await repeat.press('Search');await repeat.press('Open Handheld Microscope');
   await repeat.press('Preview hold for Copy 2');await repeat.press('Confirm hold');await repeat.text('Hold confirmed');
   const holds=()=>repeat.agent.call(APP+'.list_holds');
   const openCopy=(await holds()).holds.find(h=>h.copy_id==='C40'&&h.status==='open');assert.ok(openCopy);repeatedIds.push(openCopy.id);
   await repeat.press('Holds and queue');await repeat.press('Cancel hold for Handheld Microscope · Copy 2');
   await repeat.press('Confirm cancellation');await repeat.text('Hold cancelled.');
   assert.equal((await holds()).holds.find(h=>h.id===openCopy.id).status,'cancelled');
   const item=await repeat.agent.call(APP+'.get_item',{item_id:'I28'});
   assert.equal(item.copies.find(c=>c.id==='C40').status,'available');
  }
  assert.notEqual(...repeatedIds);
  const repeatedEnd=await repeat.data();assert.equal(repeatedEnd.snapshot.virtual_now,initialRepeat.snapshot.virtual_now);
  assert.equal(repeatedEnd.version.revision,initialRepeat.version.revision+4);
  assert.equal((await repeat.page.getByRole('alert').allTextContents()).some(Boolean),false);
  await repeat.screen('32-repeat-hold-cancel','Two same-copy holds cancelled at identical Core time, four writes and both records retained.');
  assert.deepEqual(repeat.errors,[]);
  console.log('PASS: repeated Handheld Microscope Copy 2 hold/cancel in Chromium with independent Core readback.');
  // An unrecognized server error must never reveal its raw diagnostic to the member.
  await repeat.press('Catalog');await repeat.press('Open Handheld Microscope');
  await repeat.press('Preview hold for Copy 2');
  const beforeInjected=await repeat.data();
  await repeat.page.route('**/api/call',route=>{
   const body=route.request().postDataJSON();
   return body.name===APP+'.confirm_hold'?route.fulfill({status:200,json:{status:'invalid_bundle',message:'Asset bundle validation failed: duplicate_records'}}):route.continue();
  });
  await repeat.press('Confirm hold');
  await repeat.page.getByRole('alert').filter({hasText:'We could not complete your request. Refresh and try again.'}).waitFor();
  assert.doesNotMatch(await repeat.page.locator('body').innerText(),/duplicate_records|Asset bundle validation failed/);
  assert.deepEqual((await repeat.data()).version,beforeInjected.version);


  const floor=await boot('lending-evaluation-2025','prefix:2025-09-10');
  assert.ok((await floor.agent.call(APP+'.search_items',{})).items.length>=30);
  await floor.screen('27-early-as-of-catalog','2025-09-10 as-of prefix opens the full catalog and a separate Agent reads expanded catalog.');
  const full=require('../data/evaluation-v1.json');
  const withHold=full.holds.find(h=>h.status==='open'&&full.holds.some(p=>p.member_id===h.member_id&&p.status!=='open'))?.member_id;
  assert.ok(withHold,'evaluation data has a member with open and historical holds');
  const holders=await boot('lending-evaluation-open-holds','evaluation',withHold);
  await holders.press('Holds and queue');await holders.text('Open holds');await holders.text('Past holds');
  const holdRows=(await holders.agent.call(APP+'.list_holds',{})).holds;
  const sections=label=>holders.page.locator('section').filter({has:holders.page.getByRole('heading',{name:label,exact:true})});
  for(const [label,isOpen] of [['Open holds',true],['Past holds',false]]){
   const section=sections(label), created=await section.getByText(/ · Created /).allTextContents();
   const expected=holdRows.filter(h=>(h.status==='open')===isOpen).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id.localeCompare(a.id,undefined,{numeric:true}));
   assert.deepEqual(created.map(x=>x.split(' · Created ')[1]),expected.map(h=>when(h.created_at)));
   if(isOpen)assert.ok(expected.length);assert.equal(await section.getByText(/^Expires /).count(),isOpen?expected.length:0);
  }
  assert.ok((await sections('Open holds').boundingBox()).y<(await sections('Past holds').boundingBox()).y);
  await holders.screen('28-evaluation-holds','Arun’s open hold above past holds: newest first, all creation dates, expiration only for the open hold.');
  const pendingAt=full.attempts.filter(r=>r.member_id==='M1'&&r.status==='accepted'&&r.operation==='return').at(-1).requested_at;
  const receipts=await boot('lending-evaluation-pending','prefix:'+pendingAt);
  await receipts.press('Activity and receipts');await receipts.text('Past requests and receipts');await receipts.text('Pending requests');
  const ownAttempts=(await receipts.agent.call(APP+'.list_activity',{})).attempts;
  for(const [label,pending] of [['Pending requests',true],['Past requests and receipts',false]]){
   const section=receipts.page.locator('section').filter({has:receipts.page.getByRole('heading',{name:label,exact:true})});
   const dates=await section.locator('tbody tr td:nth-child(3)').allTextContents();
   const expected=ownAttempts.filter(r=>(r.status==='pending')===pending).sort((a,b)=>Date.parse(b.requested_at)-Date.parse(a.requested_at)||b.id.localeCompare(a.id,undefined,{numeric:true}));
   assert.deepEqual(dates,expected.map(r=>when(r.requested_at)));assert.ok(dates.length);
  }
  await receipts.screen('29-evaluation-activity','Exact prefix between return request and desk decision: pending first, past receipts below, each newest first.');
  const textStyles=await receipts.page.locator('#status, article .row-top strong, article small[data-supporting-text]').evaluateAll(nodes=>nodes.map(n=>({size:parseFloat(getComputedStyle(n).fontSize),color:getComputedStyle(n).color})));
  for(const {size,color} of textStyles){assert.ok(size>=12);assert.ok(['rgb(68, 82, 104)','rgb(51, 68, 92)'].includes(color),color);}
  assert.deepEqual([...floor.errors,...holders.errors,...receipts.errors],[]);

  const march=await boot('lending-march-review','prefix:2025-03-01');
  await march.press('Current loans');await march.text('On loan now');
  const marchLoans=(await march.agent.call(APP+'.list_loans',{})).loans.filter(l=>!l.returned_at);
  assert.equal(marchLoans.length,1);
  assert.ok((await march.page.getByText(when(marchLoans[0].due_at),{exact:true}).count())>0);
  await march.screen('31-mar01-current-loan','2025-03-01 00:00 Asia/Shanghai: Mei Lin sees one current loan with its due date; independent Agent read agrees.');
  await march.press('Holds and queue');await march.text('Your queue positions');
  const marchQueue=(await march.agent.call(APP+'.list_holds',{})).queue;
  assert.equal(marchQueue.length,1);
  const queuePosition=march.page.getByText('Position '+marchQueue[0].position+' of '+marchQueue[0].length,{exact:true});
  const queueBox=await queuePosition.boundingBox(),pastBox=await march.page.getByRole('heading',{name:'Past holds',exact:true}).boundingBox();
  assert.ok(queueBox&&pastBox&&queueBox.y<pastBox.y&&queueBox.y+queueBox.height<850,'actionable queue above historical holds and in viewport');
  await march.screen('32-mar01-waitlist','Same historical clock and account: Mei Lin sees one live queue entry; independent Agent read agrees.');
  assert.deepEqual(march.errors,[]);
  if(screenDir)fs.writeFileSync(path.join(screenDir,'steps.json'),JSON.stringify(markers,null,2)+'\n');
  if(layoutDir&&layoutSource)fs.writeFileSync(path.join(layoutDir,'candidate.json'),JSON.stringify(layout,null,2)+'\n');
  console.log('PASS: '+markers.length+' ordered Chromium states; five views, same-route reload, back/forward, auth-scoped deep links and calendar history, hold/cap, desk rejection+retry, checkout/return, renewal/race, overdue/maintenance; separate Core/Agent readbacks and no JS errors.');
 }finally{
  await browser?.close();await Promise.allSettled(clients.map(c=>c.close()));await Promise.allSettled(hosts.map(h=>h.close()));p.cleanup();
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
