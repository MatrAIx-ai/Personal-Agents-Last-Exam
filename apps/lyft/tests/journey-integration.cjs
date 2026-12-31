'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const {cities,citySeed}=require('../src/cities.cjs');
const {nextAction}=require('../scripts/demo-driver.cjs');
const {toUTC}=require('../gui/booking-time.js');
const registry=path.resolve(__dirname,'../registry.json');
const out=path.resolve(__dirname,'../../../.artifacts/lyft/journey');
const usd=cents=>'$'+(cents/100).toFixed(2);
async function run(browser,city,record) {
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lyft-journey-')),run='journey-'+city.id;
  const infra=new Client('lyft','infra',run,stateDir,'journey-infra',{registry,initialProfile:'sandbox'});
  const agent=new Client('lyft','agent',run,stateDir,'journey-agent',{registry});
  const snap=()=>infra.call('env.snapshot'),view=()=>agent.call('lyft.view.get');
  const check=(label,ok)=>{assert.ok(ok,label);record.checks.push(label);};
  let host,page;
  const shot=async label=>{
    if(city.id==='chicago'||label==='failure') await page.screenshot({path:path.join(out,city.id+'-'+label+'.png'),fullPage:true});
  };
  try {
    await infra.initialize();
    const seed=citySeed(city.id), initial=toUTC('2026-12-08T08:00',city.timezone);
    assert.equal((await infra.call('env.load_seed',{data:seed,virtual_now:initial,expected_version:(await snap()).version,request_id:'pilot'})).status,'ready');
    await agent.initialize();
    host=await start({app:'lyft',registry,stateDir,run});
    page=await browser.newPage({viewport:city.id==='new-york'?{width:390,height:844}:{width:1400,height:960}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(host.accessUrl).origin)return r.continue();
      errors.push('External request');return r.abort();
    });
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const phase=async name=>page.locator('#map[data-driver-phase="'+name+'"]').waitFor();
    const transition=async()=>{
      const s=await snap(),next=nextAction(s.snapshot,'completed');
      assert.equal((await infra.call(next.name,{...next.args,expected_version:s.version})).status,'committed');
    };
    const advance=async ms=>{
      const s=await snap(), virtual_now=new Date(Date.parse(s.snapshot.virtual_now)+ms).toISOString();
      assert.equal((await infra.call('env.advance_time',{virtual_now,expected_version:s.version,request_id:'t-'+ms})).status,'committed');
    };
    await page.goto(host.accessUrl);
    await click('Add a stop');
    const stop=seed.locations[2],target=seed.locations[3];
    await page.fill('#stop',stop.name);
    await page.locator('#stop-options [data-location-id="'+stop.id+'"]').click();
    await click('See rides');
    await page.locator('#confirm-ride').waitFor();
    const q=(await view()).quotes.at(-1);
    check('Two directed legs with city-local peak pricing',q.stop_id===stop.id && q.leg_ids.length===2 &&
      q.market.percent===20 && (await page.innerText('.demand')).includes('20%') &&
      (await page.innerText('[data-testid=quote-price]'))===usd(q.fare_cents));
    await page.locator('#map[aria-label*=" to "]').waitFor();
    await shot('options');
    await page.click('#confirm-ride');
    check('Review shows stop and extra waiting cost',(await page.innerText('#pickup-dialog')).includes(stop.name)&&
      (await page.innerText('#pickup-dialog')).includes(usd(q.fare_cents+30)));
    await click('Confirm and request');await page.locator('[data-status=requested]').waitFor();
    await transition();await phase('pickup');
    const previous=await page.getAttribute('#map','data-driver-position');
    await transition();await advance(45000);
    const point=(await view()).tracking;
    await page.waitForFunction(pos=>document.querySelector('#map').dataset.driverPosition===pos,point.longitude+','+point.latitude);
    check('Moving pickup marker matches MCP',previous!==point.longitude+','+point.latitude);
    await shot('pickup');
    await transition();await transition();await phase('to_stop');
    await advance((q.stop_after_s+5)*1000);await phase('at_stop');await shot('stop');
    await advance((85+Math.floor((q.duration_s-q.stop_after_s-90)/2))*1000);await phase('to_destination');
    check('Stop wait and onward leg follow virtual time',(await view()).tracking.phase==='to_destination');
    await click('Change destination');
    await page.selectOption('#new-destination',target.id);
    await page.locator('#confirm-change:enabled').waitFor();
    const trip=(await view()).trips.at(-1);
    const plan=(await agent.call('lyft.rides.destination_preview',{id:trip.id,destination_id:target.id})).preview;
    check('Change preview is read-only and discloses revised amount',!trip.changes&&
      (await page.innerText('#confirm-change')).includes(usd(plan.total_cents)));
    await shot('preview');
    await page.click('#confirm-change');await page.getByText(/Dropoff updated/).waitFor();
    check('New dropoff replaces the old route on the rider page',(await page.innerText('#panel .route-summary')).includes(target.name));
    await transition();await page.locator('[data-status=completed]').waitFor();
    check('Settlement agrees with accepted fare and wait charge',(await page.innerText('[data-testid=fare-total]'))===usd(plan.total_cents)&&
      !(await page.locator('#map[data-driver-phase]').count()));
    await click('Rate your driver');
    await page.getByRole('radio',{name:'4 stars'}).check();
    await page.fill('#driver-feedback','Comfortable ride');
    await shot('rating');await click('Submit rating');await page.locator('.rating-result').waitFor();
    await page.reload();await page.locator('.rating-result').waitFor();
    const final=await view();
    check('Rating survives reload without changing settlement',final.trips[0].rating.stars===4&&
      final.receipts[0].amount_cents===plan.total_cents && (await page.innerText('.rating-result')).includes('Comfortable ride'));
    await click('View receipt');
    const receipt=await page.innerText('#receipt-content');
    check('Receipt shows new dropoff and no private feedback',receipt.includes(target.name)&&receipt.includes('Stop wait')&&!receipt.includes('Comfortable ride'));
    await shot('receipt');
    check('No overflow, page errors or off-device requests',!errors.length && await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal((await infra.call('env.reset',{expected_version:(await snap()).version})).status,'ready');
    assert.deepEqual((await snap()).snapshot.data,seed);
    record.passed=true;
  } catch(e) {
    if(page) {await shot('failure').catch(()=>{});record.body=await page.innerText('body').catch(()=>'');}
    throw e;
  } finally {
    await page?.close(); await host?.close();await agent.close();await infra.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch(),report={passed:false,cities:[]};
  try {
    for(const city of cities()){
      const record={city:city.id,checks:[],passed:false};report.cities.push(record);
      await run(browser,city,record);
      console.log('PASS',city.id,record.checks.length);
    }
    report.passed=true;
  } catch(e) {report.error=e.stack;console.error(e);process.exitCode=1;}
  finally {await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
})();
