'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs');
const {cities,citySeed}=require('../src/cities.cjs'),{nextAction}=require('../scripts/demo-driver.cjs'),{toUTC}=require('../gui/booking-time.js');
const app=path.resolve(__dirname,'..'),registry=path.join(app,'registry.json'),out=path.resolve(app,'../../.artifacts/lyft/booking');
const initial=require('../fixtures/clock.json').initial_time;
(async()=>{
 fs.mkdirSync(out,{recursive:true});const report={schema:'lyft.booking-acceptance.v1',app_version:require('../app.json').version,passed:false,cities:[]};
 const browser=await chromium.launch({headless:true});report.browser=browser.version();
 try { for(const city of cities()) {
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lyft-booking-')),run='booking-'+city.id;
  let host,infra,agent,page,context;const result={city:city.id,checks:[],captures:[],passed:false};report.cities.push(result);
  const check=(name,ok)=>{assert.ok(ok,name);result.checks.push(name);};
  try {
   host=await start({app:'lyft',registry,stateDir,run});infra=new Client('lyft','infra',run,stateDir,'booking-infra',{registry});agent=new Client('lyft','agent',run,stateDir,'booking-reader',{registry});await infra.initialize();await agent.initialize();
   const snapshot=()=>infra.call('env.snapshot');
   assert.equal((await infra.call('env.load_seed',{data:citySeed(city.id),virtual_now:initial,expected_version:(await snapshot()).version,request_id:'load'})).status,'ready');
   context=await browser.newContext({viewport:{width:1440,height:1000}});const errors=[],external=[];
   await context.route('**/*',r=>{if(['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname))return r.continue();external.push(r.request().url());return r.abort();});
   page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
   const shot=async label=>{const file=city.id+'-'+label+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});result.captures.push(file);};
   const sync=async()=>{const v=(await snapshot()).version;await page.waitForFunction(v=>document.querySelector('#app').dataset.version===v.epoch+':'+v.revision,v);};
   let first;
   for(let replay=0;replay<2;replay++) {
    if(replay)assert.equal((await infra.call('env.reset',{expected_version:(await snapshot()).version})).status,'ready');
    await page.goto(host.accessUrl);await page.locator('#pickup-time').waitFor();
    await page.locator('#pickup-time').click();await page.getByLabel('Pickup date and time').fill('2026-12-09T10:00');if(!replay)await shot('schedule');await page.getByRole('button',{name:'Next',exact:true}).click();
    await page.locator('#choose-rider').click();await page.getByRole('button',{name:'Order ride for someone else',exact:true}).click();
    await page.getByLabel('Rider name',{exact:true}).fill('Taylor Example');await page.getByLabel('Phone number',{exact:true}).fill('+12025550123');if(!replay)await shot('guest');await page.getByRole('button',{name:'Done',exact:true}).click();await page.locator('#preference-dialog').waitFor({state:'hidden'});
    await page.getByRole('button',{name:'See rides',exact:true}).click();await page.locator('#confirm-ride').waitFor();
    await page.getByRole('radio',{name:'Extra Comfort, 4 seats',exact:true}).click();await page.locator('[data-product=comfort][aria-checked=true]').waitFor();
    let data=await agent.call('lyft.view.get'),q=data.quotes.at(-1);
    check('Product quote preserves reservation and guest, replay '+replay,q.scheduled_pickup_at===toUTC('2026-12-09T10:00',city.timezone)&&q.rider.name==='Taylor Example');
    await page.reload();await page.locator('#confirm-ride').waitFor();check('Reload preserves booking preferences, replay '+replay,(await page.locator('.booking-summary').innerText()).includes('Taylor'));
    if(!replay) {
     check('Scheduled rides exclude Wait & Save and Priority Pickup',await page.locator('[data-product=wait_save]').isDisabled()&&await page.locator('[data-product=priority]').isDisabled());
     await page.locator('#confirm-ride').click();
     check('Guest and pickup remain visible on the final review', (await page.locator('#pickup-dialog').innerText()).includes('Taylor Example')&&!(await agent.call('lyft.view.get')).trips.length);
     await page.getByRole('button',{name:'Back to rides',exact:true}).click();
     await page.setViewportSize({width:390,height:844});await shot('mobile-quote');check('Mobile has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.setViewportSize({width:1440,height:1000});
    }
    await page.locator('#confirm-ride').click();await page.getByRole('button',{name:'Schedule ride',exact:true}).click();await page.locator('[data-status=scheduled]').waitFor();if(!replay)await shot('reserved');
    const trip=(await agent.call('lyft.rides.list')).items[0];check('MCP scheduled filter finds reservation', (await agent.call('lyft.rides.list',{status:'scheduled'})).items[0].id===trip.id);
    await page.getByRole('button',{name:'Ride history',exact:true}).click();await page.locator('.activity-item').click();await page.locator('[data-status=scheduled]').waitFor();
    await page.getByRole('button',{name:'Edit pickup time',exact:true}).click();
    await page.getByLabel('Pickup date and time').fill('2026-12-09T11:15');
    await page.getByRole('button',{name:'Save pickup time',exact:true}).click();
    await page.getByText(/Pickup updated from/).waitFor();
    const edited=(await agent.call('lyft.rides.get',{id:trip.id})).trip;
    check('Rescheduling preserves the original quote and updates local pickup',
      edited.scheduled_pickup_at===toUTC('2026-12-09T11:15',city.timezone)&&edited.quote_id===q.id&&
      (await agent.call('lyft.view.get')).quotes.at(-1).scheduled_pickup_at===q.scheduled_pickup_at);
    if(!replay)await shot('edited');
    for(let i=0;i<10;i++){const state=await snapshot(),action=nextAction(state.snapshot,'completed');if(!action)break;assert.equal((await infra.call(action.name,{...action.args,expected_version:state.version})).status,'committed');}
    await page.locator('[data-status=completed]').waitFor();await page.getByRole('button',{name:'View receipt',exact:true}).click();await page.locator('#receipt-dialog[open]').waitFor();
    data=await agent.call('lyft.view.get');check('Receipt retains guest, pickup and exact accepted amount',data.receipts[0].rider.name==='Taylor Example'&&data.receipts[0].scheduled_pickup_at===edited.scheduled_pickup_at&&data.receipts[0].amount_cents===q.fare_cents&&(await page.locator('#receipt-content').innerText()).includes('Taylor Example'));
    if(!replay)await shot('receipt');const final=(await snapshot()).snapshot;fs.writeFileSync(path.join(out,city.id+'-replay-'+replay+'.json'),JSON.stringify(final,null,2)+'\n');
    if(!replay)first={data:final.data,virtual_now:final.virtual_now};else assert.deepEqual({data:final.data,virtual_now:final.virtual_now},first);
   }
   check('Reset reproduces identical reservation, guest, dispatch and settlement',true);
   // Exercise cancellation through the GUI, then verify a new immediate guest ride.
   await page.getByRole('button',{name:'Close receipt',exact:true}).click();await page.getByRole('button',{name:'Book another ride',exact:true}).click();
   await page.locator('#pickup-time').click();await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'See rides',exact:true}).click();await page.locator('#confirm-ride').click();await page.getByRole('button',{name:'Schedule ride',exact:true}).click();await page.locator('[data-status=scheduled]').waitFor();
   await page.getByRole('button',{name:'Cancel ride',exact:true}).click();await page.getByRole('button',{name:'Cancel for free',exact:true}).click();await page.locator('[data-status=cancelled]').waitFor();check('Reserved self ride cancels for free with a receipt',(await agent.call('lyft.view.get')).receipts.at(-1).amount_cents===0);
   await page.getByRole('button',{name:'Book another ride',exact:true}).click();await page.locator('#choose-rider').click();await page.getByRole('button',{name:'Order ride for someone else',exact:true}).click();await page.getByLabel('Rider name',{exact:true}).fill('Jordan Example');await page.getByLabel('Phone number',{exact:true}).fill('+12025550124');await page.getByRole('button',{name:'Done',exact:true}).click();await page.getByRole('button',{name:'See rides',exact:true}).click();await page.locator('#confirm-ride').click();await page.getByRole('button',{name:'Confirm and request',exact:true}).click();await page.locator('[data-status=requested]').waitFor();
   check('Immediate guest ride starts requested without a reservation',(await agent.call('lyft.view.get')).trips.at(-1).rider.name==='Jordan Example'&&!(await agent.call('lyft.view.get')).trips.at(-1).scheduled_pickup_at);
   await sync();await page.getByRole('button',{name:'Cancel ride',exact:true}).click();await page.getByRole('button',{name:'Cancel for free',exact:true}).click();await page.locator('[data-status=cancelled]').waitFor();
   check('No browser errors or external requests',errors.length===0&&external.length===0);result.passed=true;
  } catch(e){if(page){await page.screenshot({path:path.join(out,city.id+'-failure.png'),fullPage:true}).catch(()=>{});result.body=await page.locator('body').innerText().catch(()=>'');}throw e;}
  finally{await context?.close();await agent?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});}
 }
 report.passed=true;
 }catch(e){report.error=e.stack;process.exitCode=1;}
 finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,cities:report.cities.length,checks:report.cities.reduce((n,c)=>n+c.checks.length,0),error:report.error}));}
})();
