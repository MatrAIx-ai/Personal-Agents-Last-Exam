'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,apply,load,stable}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const run='review-dec28b',start='2026-11-28T17:00:00Z',caseId='R202611-15';
const hostUrl=host=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Web Host not ready')),15000);
 host.once('exit',code=>{clearTimeout(timer);reject(Error('Web Host exited '+code))});
 host.stdout.on('data',chunk=>{const m=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_-]+/);if(m){clearTimeout(timer);resolve(m[0]);}});
});
(async()=>{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const f=session();let browser,host;
  try{
   const i=await f.make('infra',run),a=await f.make('agent',run);
   await load(i,start,data,bundle);
   const watches=async()=>accept(await business(a,'list_watches')).items;
   const activity=async()=>accept(await business(a,'list_activity')).items;
   let eventNo=0;
   const event=async case_id=>{const current=accept(await business(a,'read_case',{id:case_id})).item;return accept(await apply(i,{event_id:'review-b-'+(++eventNo),at:'2026-11-28T17:'+String(eventNo).padStart(2,'0')+':00Z',operation:'civic311.case_admin_updated',payload:{case_id,update_code:current.admin_update_code==='inspection_logged'?'record_corrected':'inspection_logged'}}),'committed')};
   host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
   const url=await hostUrl(host);
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]});
   const page=await browser.newPage({viewport}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const ready=route=>page.locator('#app[data-ready=true][data-route='+route+']').waitFor();
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   const route=async hash=>{await page.goto(new URL('/#/'+hash,url).href);await ready(hash.split('?')[0])};
   const check=async name=>page.getByRole('checkbox',{name,exact:true}).check();
   await page.goto(url);await ready('lookup');
   for(const term of ['zzz','R209901-99']){
    await page.getByRole('textbox',{name:'Service request number'}).fill(term);
    await click('Search cases');await ready('not-found');
    await page.locator('.trail').getByRole('link',{name:'Service Requests',exact:true}).click();
    await ready('lookup');assert.doesNotMatch(page.url(),/case_id=/);
   }
   // Repeat at the original coordinates after 0, 500 and 900 ms on the exact
   // desktop/mobile scroll positions; no preview control may be activated.
   for(const delay of [0,500,900]){
    await route('watch?request='+caseId);await check('Agency closure');
    await page.evaluate(scroll=>window.scrollTo(0,scroll),viewport.width===390?50:70);
    const preview=page.getByRole('button',{name:'Preview watch',exact:true});
    await preview.scrollIntoViewIfNeeded();
    const b=await preview.boundingBox(),p={x:b.x+10,y:b.y+b.height/2};
    await page.mouse.click(p.x,p.y);await ready('preview');
    if(delay)await page.waitForTimeout(delay);
    await page.mouse.click(p.x,p.y);await page.waitForTimeout(200);
    assert.equal(await page.locator('#app').getAttribute('data-route'),'preview','preview was discarded');
    assert.equal((await watches()).length,0);
   }
   await page.getByRole('button',{name:'Confirm watch'}).focus();await page.keyboard.press('Enter');await ready('request');
   assert.equal((await watches()).length,1);
   await click('Edit watch');await ready('watch');await check('Reopened');await click('Preview watch');await ready('preview');await click('Confirm watch');await ready('request');
   assert.equal((await watches())[0].change_types.length,2);
   const saved=stable(await snap(i));
   for(let k=0;k<3;k++){
    await page.goBack();await page.locator('#app[data-ready=true]').waitFor();
    assert.equal(await page.getByText('This watch changed in another window. Review it again.',{exact:true}).count(),0);
   }
   assert.deepEqual(stable(await snap(i)),saved);
   // Separate authoritative change must still surface as such.
   await route('request?request='+caseId);await click('Edit watch');await ready('watch');
   const existing=(await watches())[0];
   accept(await business(a,'save_watch',{id:caseId,watch_id:existing.watch_id,change_types:['admin_update'],request_id:'external-watch',expected_version:(await snap(i)).version}),'committed');
   await click('Preview watch'); // unchanged selection can be rejected before navigation
   await page.reload();await page.locator('#app[data-ready=true]').waitFor();
   assert.equal(await page.getByText('This watch changed in another window. Review it again.',{exact:true}).count(),1);
   // Supply 12 independent watches and one event each.
   for(let n=4;n<=15;n++){
    const cid='R202611-'+String(n).padStart(2,'0');
    if(cid!==caseId)accept(await business(a,'save_watch',{id:cid,change_types:['admin_update'],request_id:'watch-'+n,expected_version:(await snap(i)).version}),'committed');
   }
   const eventOrder=[15,14,4,5,6,7,8,9,10,11,12,13];
   for(const n of eventOrder)await event('R202611-'+String(n).padStart(2,'0'));
   assert.equal((await activity()).length,12);
   await route('activity');
   const targetRec=(await activity()).find(x=>x.case_id==='R202611-14');
   const key='activity:'+targetRec.activity_id,card=page.locator('[data-activity-id="'+targetRec.activity_id+'"]');
   const ack=page.locator('[data-feed-key="'+key+'"]');
   await ack.evaluate(e=>e.scrollIntoView({block:'center'}));
   const b=await ack.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
   const stale=async r=>{if(r.request().postDataJSON().name==='civic311.ack_activity')await event('R202611-15');await r.continue()};
   await page.route('**/api/call',stale);await page.mouse.click(x,y);
   const notice=card.getByText('Activity was updated before this acknowledgement. Review it again.',{exact:true});
   await notice.waitFor();await page.unroute('**/api/call',stale);
   const after=await ack.boundingBox(),noticeBox=await notice.boundingBox();
   assert.ok(Math.abs(after.y-b.y)<=1,'button moved '+(after.y-b.y));assert.ok(noticeBox.y>=0&&noticeBox.y<viewport.height);
   assert.equal((await activity()).filter(x=>x.acknowledged_at).length,0);
   await page.mouse.click(x,y);await card.getByText('Acknowledged',{exact:true}).waitFor();
   assert.deepEqual((await activity()).filter(x=>x.acknowledged_at).map(x=>x.activity_id),[targetRec.activity_id]);
   // Lost response after a commit is reconciled by the next read, no retry.
   const r2=(await activity()).find(x=>!x.acknowledged_at);
   const c2=page.locator('[data-activity-id="'+r2.activity_id+'"]');
   const calls=[],lost=async route=>{
    const body=route.request().postDataJSON();
    if(body.name!=='civic311.ack_activity')return route.continue();
    const response=await route.fetch(),outcome=await response.json();calls.push({body,outcome});
    return route.fulfill({status:200,contentType:'application/json',body:'{'});
   };
   await page.route('**/api/call',lost);
   await c2.getByRole('button',{name:'Acknowledge '+r2.case_id}).click();
   await c2.getByText('Acknowledged',{exact:true}).waitFor();await click('Refresh');
   await page.getByText('Watches and activity refreshed.',{exact:true}).waitFor();
   assert.equal(await c2.getByText('No confirmation received.',{exact:false}).count(),0);
   assert.equal(await c2.getByRole('button',{name:'Acknowledge '+r2.case_id}).count(),0);
   assert.equal(calls.length,1);assert.equal(calls[0].outcome.status,'committed');
   await page.unroute('**/api/call',lost);
   const r3=(await activity()).find(x=>!x.acknowledged_at),c3=page.locator('[data-activity-id="'+r3.activity_id+'"]');
   // Lost before a write remains actionable and freezes the exact envelope.
   const retryCalls=[],lostBefore=async route=>{
    const body=route.request().postDataJSON();
    if(body.name!=='civic311.ack_activity')return route.continue();
    retryCalls.push(body);
    if(retryCalls.length===1)return route.fulfill({status:200,contentType:'application/json',body:'{'});
    return route.continue();
   };
   await page.route('**/api/call',lostBefore);await c3.getByRole('button',{name:'Acknowledge '+r3.case_id}).click();
   await c3.getByText('No confirmation received.',{exact:false}).waitFor();
   assert.equal(await c3.getByText('Acknowledged',{exact:true}).count(),0);
   await c3.getByRole('button',{name:'Acknowledge '+r3.case_id}).click();await c3.getByText('Acknowledged',{exact:true}).waitFor();
   assert.deepEqual(retryCalls[0],retryCalls[1]);assert.equal((await activity()).filter(x=>x.acknowledged_at).length,3);
   await page.unroute('**/api/call',lostBefore);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({viewport,chromium:browser.version(),notFoundBreadcrumb:2,previewRepeatDelays:[0,500,900],ownBackCount:3,refusedButtonY:[b.y,after.y],localNoticeY:noticeBox.y,repeatAcknowledgedOnlyTarget:true,lostAfterCommitWrites:calls.length,lostBeforeRetrySameEnvelope:true,consoleErrors:errors}));
  }finally{await browser?.close();host?.kill();await f.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
