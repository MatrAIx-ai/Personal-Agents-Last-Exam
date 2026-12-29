'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,apply,load}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const case_id='R202611-15',run='review-scroll-browser',start='2026-11-28T17:00:00Z';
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
 const output=process.env.PALE_EVIDENCE_DIR||path.join(__dirname,'../evidence/review-dec27-scroll');
 fs.mkdirSync(output,{recursive:true});
 const baseline=process.env.PALE_BASELINE==='1',results=[];
 for(const viewport of [{width:1280,height:850},{width:390,height:844}].filter(v=>!process.env.PALE_WIDTH||v.width===Number(process.env.PALE_WIDTH))){
  const f=session();let browser,host;
  try{
   const i=await f.make('infra',run),a=await f.make('agent',run);
   await load(i,start,data,bundle);
   accept(await business(a,'save_watch',{id:case_id,change_types:['admin_update'],request_id:'watch',expected_version:(await snap(i)).version}),'committed');
   for(let k=1;k<=5;k++)accept(await apply(i,{event_id:'review-admin-'+k,at:'2026-11-28T17:0'+k+':00Z',operation:'civic311.case_admin_updated',payload:{case_id,update_code:k%2?'inspection_logged':'record_corrected'}}),'committed');
   const records=accept(await business(a,'list_activity')).items;
   assert.equal(records.length,5);
   host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
   const url=await hostUrl(host);
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]});
   const page=await browser.newPage({viewport}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const ready=route=>page.locator('#app[data-ready=true][data-route='+route+']').waitFor();
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   const y=()=>page.evaluate(()=>window.scrollY);
   const shot=label=>page.screenshot({path:path.join(output,(baseline?'baseline':'fixed')+'-'+viewport.width+'-'+label+'.png')});
   await page.goto(url);await ready('lookup');
   await click('Next cases');await ready('lookup');
   const row=page.getByRole('button',{name:'Open R202610-08',exact:true});
   await row.evaluate(e=>e.scrollIntoView({block:'center'}));
   const listBefore=await y(),rowBefore=await row.boundingBox(),listURL=page.url();
   assert.ok(listBefore>0);await shot('list-before');
   await row.click();await ready('request');const detailY=await y();
   assert.equal(detailY,0);const detailURL=page.url();
   await page.goBack();await ready('lookup');await page.waitForTimeout(150);
   assert.equal(page.url(),listURL);
   const listAfter=await y(),rowAfter=await row.boundingBox();await shot('list-back');
   await page.goForward();await ready('request');assert.equal(page.url(),detailURL);assert.equal(await y(),detailY);
   await page.goBack();await ready('lookup');await page.waitForTimeout(150);
   const listAgain=await y();
   await page.reload();await ready('lookup');await page.waitForTimeout(150);
   const listReload=await y();
   await click('Watches and activity');await ready('activity');
   const card=page.locator('.reminder').last();
   assert.equal(await page.locator('.reminder').count(),5);
   await card.getByRole('button',{name:'Acknowledge '+case_id}).evaluate(e=>e.scrollIntoView({block:'center'}));
   const activityBefore=await y(),activityCardBefore=(await card.boundingBox()).y;assert.ok(activityBefore>0);await shot('activity-before');
   await card.getByRole('button',{name:'Acknowledge '+case_id}).click();
   await card.getByText('Acknowledged',{exact:true}).waitFor();
   await page.waitForTimeout(150);
   const activityAfter=await y(),activityCardAfter=(await card.boundingBox()).y,activityMax=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);await shot('activity-after');
   console.log(JSON.stringify({viewport,detailY,listBefore,listAfter,listAgain,listReload,rowBefore:rowBefore.y,rowAfter:rowAfter.y,activityBefore,activityAfter,activityCardBefore,activityCardAfter,activityMax}));
   // Independent Core read after the browser write; retry read-only calls if
   // concurrent test processes delay MCP transport on a loaded host.
   let after;
   for(let k=0;k<3&&!after;k++)try{after=accept(await business(a,'list_activity')).items}catch(e){if(k===2||!String(e).includes('timed out'))throw e;}
   assert.equal(after.filter(x=>x.acknowledged_at).length,1);assert.equal(after.at(-1).activity_id,records.at(-1).activity_id);assert.ok(after.at(-1).acknowledged_at);
   const result={viewport,chromium:browser.version(),listURL:listURL.split('#')[1],detailY,listBefore,listAfter,listAgain,listReload,rowBefore:rowBefore.y,rowAfter:rowAfter.y,activityBefore,activityAfter,activityCardBefore,activityCardAfter,activityMax,acknowledgedId:after.at(-1).activity_id,errors};
   if(!baseline){
    // The first response is deliberately truncated only after Core commits.
    // Authoritative read must reconcile the committed acknowledgement without another write.
    const retryCard=page.locator('.reminder').nth(3),retryButton=retryCard.getByRole('button',{name:'Acknowledge '+case_id}),calls=[];
    const intercept=async route=>{
     const body=route.request().postDataJSON();
     if(body.name!=='civic311.ack_activity')return route.continue();
     const response=await route.fetch(),outcome=await response.json();calls.push({body,outcome});
     if(calls.length===1)return route.fulfill({status:200,contentType:'application/json',body:'{'});
     await route.fulfill({response});
    };
    await page.route('**/api/call',intercept);
    await retryButton.evaluate(e=>e.scrollIntoView({block:'center'}));
    const retryBefore=await y();await retryButton.click();await page.getByText('Activity acknowledged.',{exact:true}).waitFor();await retryButton.waitFor({state:'detached'});await retryCard.getByText('Acknowledged',{exact:true}).waitFor();
    await page.waitForTimeout(150);const retryAfter=await y();
    await page.unroute('**/api/call',intercept);
    assert.equal(calls.length,1);assert.equal(calls[0].outcome.status,'committed');assert.equal(await retryCard.getByText('No confirmation received.',{exact:false}).count(),0);
    const retried=accept(await business(a,'list_activity')).items;
    assert.equal(retried.filter(x=>x.acknowledged_at).length,2);
    assert.ok(retried[3].acknowledged_at);
    assert.ok(Math.abs(retryAfter-retryBefore)<=1);
    result.retry={scrollBefore:retryBefore,scrollAfter:retryAfter,confirmedByRead:true,acknowledgedId:retried[3].activity_id};
   }
   results.push(result);console.log(JSON.stringify(result));assert.deepEqual(errors,[]);
   if(baseline){assert.ok(Math.abs(listAfter-listBefore)>100);assert.equal(activityAfter,0)}
   else{assert.ok(Math.abs(listAfter-listBefore)<=1);assert.ok(Math.abs(rowAfter.y-rowBefore.y)<=1);assert.ok(Math.abs(listAgain-listBefore)<=1);assert.ok(Math.abs(listReload-listBefore)<=1);assert.ok(Math.abs(activityAfter-activityBefore)<=1)}
  } finally{await browser?.close();host?.kill();await f.close()}
 }
 fs.writeFileSync(path.join(output,(baseline?'baseline':'fixed')+'.json'),JSON.stringify(results,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
