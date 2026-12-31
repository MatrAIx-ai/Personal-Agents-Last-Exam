'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const {startDriver}=require('../scripts/demo-driver.cjs');
const {citySeed}=require('../src/cities.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const registry=path.resolve(__dirname,'../registry.json');
const out=path.resolve(__dirname,'../../../.artifacts/lyft/motion');
async function test() {
  fs.mkdirSync(out,{recursive:true});
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lyft-motion-')),run='motion';
  const infra=new Client('lyft','infra',run,stateDir,'demo-test',{registry,initialProfile:'sandbox'});
  let host,browser,page,stop;
  const errors=[];
  try {
    await infra.initialize();
    const seed=citySeed('chicago');
    const {version}=await infra.call('env.snapshot');
    assert.equal((await infra.call('env.load_seed',{data:seed,virtual_now:'2026-12-08T23:00:00Z',expected_version:version,request_id:'pilot'})).status,'ready');
    host=await start({app:'lyft',registry,stateDir,run});
    browser=await chromium.launch();page=await browser.newPage({viewport:{width:1360,height:900}});
    page.on('pageerror',e=>errors.push(e.message));
    const shot=name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(host.accessUrl);
    await click('Add a stop');
    await click('Choose stop location on map');
    const rect=await page.locator('#map').boundingBox();
    const drag=(x,y)=>page.mouse.move(rect.x+rect.width*x,rect.y+rect.height*y,{steps:6});
    await drag(.3,.3);await page.mouse.down();
    const first=await page.inputValue('.map-picker select');
    await drag(.7,.6);await page.mouse.up();
    assert.notEqual(await page.inputValue('.map-picker select'),first);
    await page.selectOption('.map-picker select',seed.locations[2].id);
    await shot('picker');await click('Use place');
    assert.equal(await page.inputValue('#stop'),seed.locations[2].name);
    await click('See rides');await page.click('#confirm-ride');await click('Confirm and request');
    await page.locator('[data-status=requested]').waitFor();
    stop=startDriver(infra,'completed',1350,e=>errors.push(e.message));
    const phases=await page.evaluate(()=>new Promise(resolve=>{
      const positions={},map=document.querySelector('#map');
      const timer=setInterval(()=>{
        const phase=map.dataset.driverPhase;
        if(phase) (positions[phase]??=new Set()).add(map.dataset.driverPosition);
        if(document.querySelector('[data-status=completed]')||Date.now()-start>65000) {
          clearInterval(timer);resolve(Object.fromEntries(Object.entries(positions).map(([k,v])=>[k,v.size])));
        }
      },100),start=Date.now();
    }));
    assert.ok(phases.pickup>=2 && phases.to_stop>=1 && phases.at_stop>=1 && phases.to_destination>=2,JSON.stringify(phases));
    assert.equal((await infra.call('env.snapshot')).snapshot.data.trips[0].status,'completed');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({passed:true,positions:phases},null,2)+'\n');
    console.log('PASS drag selection and automatic driver',phases);
  } catch(e) {
    await page?.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});
    throw e;
  } finally {
    await stop?.();await browser?.close();await host?.close();await infra.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
