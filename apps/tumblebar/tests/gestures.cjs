'use strict';
// Physical inputs through Chromium and the same Host/Core as the main walkthrough.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {instance}=require('./runtime.cjs');
const fixture=name=>structuredClone(require('../fixtures/'+name+'.json'));
const mobile={width:390,height:844};
const desktop={width:1280,height:720};
instance(async({host,agent,admin,load,snapshot})=>{
  const web=await host(),browser=await chromium.launch();
  try {
    const page=await browser.newPage({hasTouch:true,viewport:mobile,locale:'en-US'});
    page.setDefaultTimeout(10000);
    const errors=[],charges=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if (!r.ok()) errors.push([r.url(),r.status()]);});
    page.on('request',req=>{
      if (req.url().endsWith('/api/call')) {
        const {button}=req.postDataJSON().arguments;
        if (button==='buy' || button==='unlock') charges.push(button);
      }
    });
    const tile=(r,c)=>page.locator('[data-row="'+r+'"][data-col="'+c+'"]');
    const crate=page.locator('#crate'),pay=page.locator('#options button').last();
    const ready=()=>page.locator('#board[aria-busy="false"] .tile').first().waitFor();
    const read=()=>agent.call('tumblebar.state.get');
    const reset=async(...args)=>{
      const res=await load(...args);
      assert.equal(res.status,'ready',res.message);
      await page.reload();
      await ready();
    };
    const center=async loc=>{
      const {x,y,width,height}=await loc.boundingBox();
      return [Math.round(x+width/2),Math.round(y+height/2)];
    };
    const taps=async(n,delay)=>{
      await crate.evaluate(x=>x.scrollIntoView({block:'center'}));
      const xy=await center(crate);
      for (let i=0;i<n;i++) {
        await page.touchscreen.tap(...xy);
        await page.waitForTimeout(delay);
        await ready();
        assert.deepEqual(await center(crate),xy);
      }
    };
    const focus=()=>page.evaluate(()=>document.activeElement.textContent);
    const safe=async()=>{
      await ready();
      assert.equal((await read()).diamonds,30);
      assert.deepEqual(charges,[]);
      assert.ok((await snapshot()).snapshot.data.accounts[0].event_log.every(e=>!e.flags.diamonds_spent));
    };
    await page.goto(web.accessUrl);
    await ready();
    const two=fixture('minimal');
    two.accounts[0].counters.stamina=2;
    two.accounts[0].selected={row:4,col:5};
    await reset(two);
    await taps(5,400);
    await safe();
    assert.equal((await read()).stamina,0);
    console.log('390px fixed-point 5 taps, 400ms apart, two drops and no charge');

    await page.setViewportSize(desktop);
    await reset(fixture('spending-limit'));
    const lock=tile(2,6),xy=await center(lock);
    await page.mouse.dblclick(...xy);
    await ready();
    assert.equal(await focus(),'Skip');
    await safe();
    assert.equal((await read()).dialog.kind,'unlock');
    // Also cover delivery of the second click after the first response.
    await reset(fixture('spending-limit'));
    await page.mouse.click(...xy);
    await ready();
    assert.equal(await focus(),'Skip');
    await page.mouse.click(...xy,{clickCount:2});
    await page.waitForTimeout(650);
    await page.mouse.click(...xy);
    await safe();
    assert.equal((await read()).board.cells.find(x=>x.row===2&&x.col===6).item.kind,'locked');
    console.log('1280px lock double click and repeat after settling');

    await reset(fixture('drag-check'));
    await crate.press('Enter');
    await ready();
    assert.equal(await focus(),'Close');
    assert.ok(await pay.isDisabled());
    await page.keyboard.press('Enter');
    await page.mouse.click(...await center(pay));
    await safe();
    assert.equal((await read()).dialog.kind,'energy');
    console.log('two Enter presses and immediate pay click ignored');

    for (const key of ['Enter','Space']) {
      await reset(fixture('drag-check'));
      await crate.focus();
      await page.keyboard.down(key);
      if (key==='Space') await page.keyboard.up(key);
      await ready();
      assert.equal(await focus(),'Close');
      await page.waitForTimeout(650);
      if (key==='Space') await page.keyboard.down(key);
      // Even if focus moves, repeat keydown cannot authorize a charge.
      await pay.focus();
      await page.keyboard.down(key);
      await page.keyboard.up(key);
      await safe();
      assert.equal((await read()).dialog.kind,'energy');
      console.log('held',key,'across focus change');
    }
    await page.keyboard.press('Enter');
    await ready();
    assert.deepEqual(charges,['buy']);
    assert.equal((await read()).diamonds,10);
    console.log('fresh keyboard choice spends exactly once');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}).catch(error=>{console.error(error);process.exitCode=1;});
