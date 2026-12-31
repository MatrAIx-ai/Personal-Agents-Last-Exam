'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs');
const {cities,citySeed}=require('../src/cities.cjs'),{nextAction}=require('../scripts/demo-driver.cjs');
const registry=path.resolve(__dirname,'../registry.json'),out=path.resolve(__dirname,'../../../.artifacts/lyft/requirements');
(async()=>{
 fs.mkdirSync(out,{recursive:true});const report={schema:'lyft.requirements.v1',app_version:require('../app.json').version,passed:false,cities:[]};let browser;
 try {browser=await chromium.launch({headless:true});report.browser=browser.version();
 for(const city of cities()){
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lyft-requirements-')),run='requirements-'+city.id;let host,infra,agent,context,page;
  const entry={city:city.id,checks:[],captures:[],passed:false};report.cities.push(entry);const check=(name,ok)=>{assert.ok(ok,name);entry.checks.push(name);};
  try{
   host=await start({app:'lyft',registry,stateDir,run});infra=new Client('lyft','infra',run,stateDir,'requirements-infra',{registry});agent=new Client('lyft','agent',run,stateDir,'requirements-agent',{registry});await infra.initialize();await agent.initialize();
   const snapshot=()=>infra.call('env.snapshot');assert.equal((await infra.call('env.load_seed',{data:citySeed(city.id),virtual_now:require('../fixtures/clock.json').initial_time,expected_version:(await snapshot()).version,request_id:'load'})).status,'ready');
   context=await browser.newContext({viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(15000);const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await context.route('**/*',r=>{if(['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname))return r.continue();external.push(r.request().url());return r.abort();});
   const shot=async label=>{const file=city.id+'-'+label+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});const state=await snapshot();entry.captures.push({file,label,viewport:page.viewportSize(),version:state.version,virtual_now:state.snapshot.virtual_now});};
   await page.goto(host.accessUrl);await page.locator('#ride-requirements').click();await page.getByLabel('Passengers',{exact:true}).fill('6');await page.getByLabel('Maximum fare (USD, optional)',{exact:true}).fill('1');await page.getByRole('button',{name:'Apply requirements',exact:true}).click();await page.getByRole('button',{name:'See rides',exact:true}).click();await page.locator('#notice').filter({hasText:'No selected ride meets'}).waitFor();check('Impossible budget creates no quote',(await agent.call('lyft.view.get')).quotes.length===0);await shot('budget-rejected');
   await page.locator('#ride-requirements').click();await page.getByLabel('Maximum fare (USD, optional)',{exact:true}).fill('100');await page.getByLabel('Ride preference',{exact:true}).selectOption('large_vehicle');await page.getByRole('button',{name:'Apply requirements',exact:true}).click();await page.getByRole('button',{name:'See rides',exact:true}).click();await page.locator('[data-product=xl][aria-checked=true]').waitFor();
   check('Capacity and preference disable incompatible products',await page.locator('[data-product=standard]').isDisabled()&&await page.locator('[data-product=black]').isDisabled());await shot('eligible-xl');await page.reload();await page.locator('[data-product=xl][aria-checked=true]').waitFor();check('Reload retains requirements',(await agent.call('lyft.view.get')).quotes.at(-1).constraints.passenger_count===6);
   await page.locator('#confirm-ride').click();await page.getByRole('button',{name:'Confirm and request',exact:true}).click();await page.locator('[data-status=requested]').waitFor();
   const denied=await agent.call('env.apply_event',{event:{event_id:'forged',at:require('../fixtures/clock.json').initial_time,operation:'lyft.ride.transition',payload:{trip_id:'trip-1',status:'driver_cancelled'}},expected_version:(await snapshot()).version});check('Agent cannot inject driver cancellation',denied.status==='permission_denied');
   async function drive(){for(let i=0;i<10;i++){const s=await snapshot(),a=nextAction(s.snapshot,'driver-cancellation');if(!a)return;assert.equal((await infra.call(a.name,{...a.args,expected_version:s.version})).status,'committed');}}
   await drive();await page.locator('[data-status=driver_cancelled]').waitFor();await shot('driver-cancelled');await page.getByRole('button',{name:'View receipt',exact:true}).click();await page.locator('#receipt-dialog[open]').waitFor();await shot('zero-receipt');const receipt=(await agent.call('lyft.view.get')).receipts[0];check('Driver cancellation settles zero with retained constraints',receipt.amount_cents===0&&receipt.constraints.passenger_count===6);await page.getByRole('button',{name:'Close receipt',exact:true}).click();
   await page.getByRole('button',{name:'Try again',exact:true}).click();
   check('Retry labels provisional stops',await page.locator('.map-key').filter({hasText:'Pickup and dropoff points are provisional.'}).isVisible());
   await page.getByRole('button',{name:'See rides',exact:true}).click();
   await page.locator('[data-product=xl][aria-checked=true]').waitFor();
   const retry=(await agent.call('lyft.view.get')).quotes.at(-1);
   assert.deepEqual(retry.constraints,receipt.constraints);
   check('Retry preserves six passengers, budget and vehicle preference',retry.ride_type==='xl'&&retry.constraints.passenger_count===6&&retry.constraints.max_fare_cents===10000&&retry.constraints.preference==='large_vehicle');
   await page.locator('#confirm-ride').click();await page.getByRole('button',{name:'Confirm and request',exact:true}).click();await page.locator('[data-status=requested]').waitFor();await drive();await page.locator('[data-status=completed]').waitFor();await shot('retry-completed');
   const receipts=(await agent.call('lyft.view.get')).receipts;
   assert.deepEqual(receipts[1].constraints,retry.constraints);
   check('Retry completes with a separate receipt',receipts.length===2&&receipts[1].trip_id!==receipt.trip_id&&receipts[1].amount_cents===retry.fare_cents);
   check('No browser errors or external requests',!errors.length&&!external.length);fs.writeFileSync(path.join(out,city.id+'-state.json'),JSON.stringify((await snapshot()).snapshot,null,2)+'\n');entry.passed=true;
  }catch(e){if(page){await page.screenshot({path:path.join(out,city.id+'-failure.png'),fullPage:true}).catch(()=>{});entry.failure_body=await page.locator('body').innerText().catch(()=>'');}throw e;}
  finally{await context?.close();await agent?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
 }
 report.passed=true;
 }catch(e){report.error=e.stack;process.exitCode=1;}
 finally{await browser?.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,cities:report.cities.length,checks:report.cities.reduce((n,c)=>n+c.checks.length,0),error:report.error}));}
})();
