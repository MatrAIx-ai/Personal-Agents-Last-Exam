'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,apply,load}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const case_id='R202611-15',run='review-dec28',start='2026-11-28T17:00:00Z';
const viewports=[{width:1280,height:850},{width:390,height:844}];
async function hostUrl(host){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Web Host did not start')),15000);
  host.once('exit',code=>{clearTimeout(timer);reject(Error('Web Host exited '+code));});
  host.stdout.on('data',chunk=>{
   const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_-]+/);
   if(match){clearTimeout(timer);resolve(match[0]);}
  });
 });
}
(async()=>{
 for(const viewport of viewports.filter(v=>!process.env.PALE_WIDTH||v.width===Number(process.env.PALE_WIDTH))){
  const f=session();let browser,host;
  try{
   const i=await f.make('infra',run),a=await f.make('agent',run);
   await load(i,start,data,bundle);
   const event=async k=>accept(await apply(i,{event_id:'review-admin-'+k,at:'2026-11-28T17:'+String(k).padStart(2,'0')+':00Z',operation:'civic311.case_admin_updated',payload:{case_id,update_code:k%2?'inspection_logged':'record_corrected'}}),'committed');
   const activity=async()=>accept(await business(a,'list_activity')).items;
   const watches=async()=>accept(await business(a,'list_watches')).items;
   host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
   const url=await hostUrl(host);
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]});
   const page=await browser.newPage({viewport}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const ready=route=>page.locator('#app[data-ready=true][data-route='+route+']').waitFor();
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   const route=async hash=>{await page.goto(new URL('/#/'+hash,url).href);await ready(hash.split('?')[0]);};
   const y=()=>page.evaluate(()=>scrollY);
   const focus=()=>page.evaluate(()=>document.activeElement.id||document.activeElement.dataset.feedKey);
   const visible=loc=>loc.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;});
   const report={viewport,chromium:browser.version()};

   await page.addInitScript(()=>{
    window.historyCalls=0;
    const old=history.replaceState;
    history.replaceState=function(...args){window.historyCalls++;return old.apply(this,args);};
   });
   await page.goto(url);await ready('lookup');
   await click('Next cases');await ready('lookup');
   const beforeCalls=await page.evaluate(()=>historyCalls);
   await page.evaluate(async()=>{
    for(let i=0;i<225;i++){scrollTo(0,i%2?500:800);await new Promise(r=>setTimeout(r,22));}
   });
   const count=await page.evaluate(()=>historyCalls)-beforeCalls;
   assert.ok(count<10,'history mutations during 225 scrolls: '+count);
   const row=page.getByRole('button',{name:'Open R202610-08',exact:true});
   await row.evaluate(e=>e.scrollIntoView({block:'center'}));
   const scroll=await y();await row.click();await ready('request');
   assert.match(page.url(),/#\/request\?request=R202610-08.*offset=15/);
   await page.goBack();await ready('lookup');assert.ok(Math.abs(await y()-scroll)<=1);
   await row.click();await ready('request');
   await page.locator('.trail').getByRole('link',{name:'Service Requests',exact:true}).click();await ready('lookup');
   assert.match(page.url(),/offset=15/);
   report.scrolling={events:225,historyMutations:count,breadcrumbOffset:15};

   const borough=page.getByRole('combobox',{name:'Borough'}),status=page.getByRole('combobox',{name:'Status'}),from=page.getByLabel('Date from');
   await borough.selectOption('QUEENS');await status.selectOption('closed');await from.fill('2026-01-01');
   await click('Next cases');await ready('lookup');assert.equal(await borough.inputValue(),'QUEENS');assert.equal(await status.inputValue(),'closed');assert.equal(await from.inputValue(),'2026-01-01');
   await page.goBack();await ready('lookup');assert.equal(await borough.inputValue(),'QUEENS');assert.equal(await from.inputValue(),'2026-01-01');
   await from.fill('12026-01-01');await click('Apply filters');
   await page.getByText('Enter a valid date with a four-digit year.').waitFor();assert.doesNotMatch(page.url(),/12026/);
   await from.fill('2026-01-01');await click('Apply filters');await ready('lookup');
   assert.match(page.url(),/borough=QUEENS/);assert.equal(await focus(),'matches');assert.ok(await visible(page.locator('#matches')));
   await page.getByRole('textbox',{name:'Service request number'}).fill('R202611-13');await click('Search cases');await ready('lookup');
   assert.equal(await focus(),'matches');assert.ok(await visible(page.locator('#matches')));
   report.filters={draftRetained:true,dateRejected:true,appliedAndSearchVisible:true};

   await route('watch?request='+case_id);
   await page.getByRole('checkbox',{name:'Agency closure'}).check();
   const preview=page.getByRole('button',{name:'Preview watch'});
   await preview.scrollIntoViewIfNeeded();
   const box=await preview.boundingBox(),x=box.x+box.width/2,z=box.y+box.height/2;
   await page.mouse.click(x,z);await ready('preview');
   await page.mouse.click(x,z,{clickCount:2});await page.waitForTimeout(800);
   // A slower repeated click must still land outside the confirmation.
   const confirmBox=await page.getByRole('button',{name:'Confirm watch'}).boundingBox();
   assert.ok(x<confirmBox.x||x>confirmBox.x+confirmBox.width||z<confirmBox.y||z>confirmBox.y+confirmBox.height);
   await page.mouse.click(x,z);await page.waitForTimeout(100);
   assert.equal((await watches()).length,0);
   await page.getByRole('button',{name:'Confirm watch'}).focus();await page.keyboard.press('Enter');await ready('request');
   assert.equal((await watches()).length,1);
   await page.goBack();await ready('watch');
   assert.equal(await page.getByText('This watch changed in another window. Review it again.',{exact:true}).count(),0);
   report.preview={doubleClickNoWrite:true,keyboardConfirm:true,ownBackNoFalseConflict:true};

   const w=(await watches())[0];
   accept(await business(a,'save_watch',{id:case_id,watch_id:w.watch_id,change_types:['admin_update'],request_id:'watch-admin',expected_version:(await snap(i)).version}),'committed');
   for(let k=1;k<=12;k++)await event(k);
   await route('activity');
   const cards=page.locator('.reminder');
   assert.equal(await cards.count(),12);
   const first=cards.nth(10).getByRole('button',{name:'Acknowledge '+case_id});
   await first.evaluate(e=>e.scrollIntoView({block:'center'}));await first.focus();const oldY=await y(),oldKey=await focus(),oldTop=(await first.boundingBox()).y;
   const stale=async r=>{if(r.request().postDataJSON().name==='civic311.ack_activity')await event(13);await r.continue();};
   await page.route('**/api/call',stale);await page.keyboard.press('Enter');await page.getByText('Activity was updated before this acknowledgement. Review it again.').waitFor();await page.unroute('**/api/call',stale);
   assert.equal(await focus(),oldKey);assert.ok(Math.abs((await page.locator('[data-feed-key="'+oldKey+'"]').boundingBox()).y-oldTop)<=1);
   assert.equal((await activity()).filter(x=>x.acknowledged_at).length,0);

   const byKey=key=>page.locator('[data-feed-key="'+key+'"]');
   const lostCalls=[];
   const lost=async r=>{
    const body=r.request().postDataJSON();
    if(body.name!=='civic311.ack_activity')return r.continue();
    const response=await r.fetch(),outcome=await response.json();lostCalls.push({body,outcome});
    if(lostCalls.length===1)return r.fulfill({status:200,contentType:'application/json',body:'{'});
    return r.fulfill({response});
   };
   await page.route('**/api/call',lost);
   await byKey(oldKey).click();await page.locator('[data-feed-key="'+oldKey+'"].acknowledged').waitFor();assert.equal(await byKey(oldKey).textContent(),'Acknowledged');
   const secondKey='activity:'+(await activity()).find(x=>!x.acknowledged_at).activity_id;
   await byKey(secondKey).click();await page.locator('[data-feed-key="'+secondKey+'"].acknowledged').waitFor();
   assert.equal((await activity()).filter(x=>x.acknowledged_at).length,2);
   assert.equal(await byKey(secondKey).textContent(),'Acknowledged');
   await event(14);await click('Refresh');await page.getByText('Watches and activity refreshed.').waitFor();
   assert.equal(await cards.count(),14);
   assert.equal(lostCalls.length,2);assert.equal(lostCalls[0].outcome.status,'committed');assert.equal(await page.getByText('No confirmation received.',{exact:false}).count(),0);
   assert.equal((await activity()).filter(x=>x.acknowledged_at).length,2);
   assert.equal(await byKey(oldKey).textContent(),'Acknowledged');
   await page.unroute('**/api/call',lost);
   report.activity={staleScroll:oldY,staleFocus:oldKey,independentAck:true,newEventVisible:true,confirmedByRead:true,extraWrites:0};
   assert.deepEqual(errors,[]);console.log(JSON.stringify(report));
  }finally{await browser?.close();host?.kill();await f.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
