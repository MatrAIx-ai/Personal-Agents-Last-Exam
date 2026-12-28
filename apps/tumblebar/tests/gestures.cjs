'use strict';
// Physical inputs through Chromium and the same Host/Core as the main walkthrough.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {instance}=require('./runtime.cjs');
const {gear,reward}=require('../src/model.cjs');
const output=process.argv[2];
if (output) require('node:fs').mkdirSync(output,{recursive:true});
const fixture=name=>structuredClone(require('../fixtures/'+name+'.json'));
const mobile={width:390,height:844};
const desktop={width:1280,height:720};
instance(async({host,agent,admin,load,snapshot})=>{
  const web=await host(),browser=await chromium.launch();
  try {
    const page=await browser.newPage({hasTouch:true,viewport:mobile,locale:'en-US'});
    page.setDefaultTimeout(10000);
    const capture=async name=>{
      if (!output) return;
      await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      await page.screenshot({path:require('node:path').join(output,name+'.png'),fullPage:!name.startsWith('move-denied') && !['mobile-repeat','offline-refresh','offline-crate','offline-credits'].includes(name)});
    };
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
    const icon=await page.evaluate(async()=>{
      const r=await fetch(document.querySelector('link[rel=icon]').href);
      return [r.status,r.headers.get('content-type').split(';')[0]];
    });
    assert.deepEqual(icon,[200,'image/x-icon']);
    for (const width of [320,360,412,700,768,1051,1280,390]) {
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>{
        const board=document.querySelector('#board');
        return document.body.scrollWidth<=innerWidth && board.scrollWidth<=board.clientWidth &&
          document.querySelector('#crate img').offsetWidth>0 &&
          [...board.querySelectorAll('.tile')].every(t=>t.scrollWidth<=t.clientWidth+1);
      }),'Fit at '+width);
    }
    await capture('mobile-start');
    await taps(4,700);
    assert.equal((await read()).stamina,4);
    assert.deepEqual((await snapshot()).snapshot.data.accounts[0].event_log.map(x=>x.result),Array(4).fill('dropped'));
    console.log('favicon and responsive widths, four fixed taps including a collectible');
    // Use the same event through the public runtime and inspect both views.
    for (const [device,label] of [['phone-avery','phone-avery'],['constructor','constructor'],['phone','Phone']]) {
      await reset(fixture('phone-round'));
      const event=structuredClone(require('../examples/phone-round.json'));
      event.payload.device=device;
      assert.equal((await admin('apply_event',{event})).status,'committed');
      const rows=(await agent.call('tumblebar.activity.list')).activity;
      assert.equal(rows.find(row=>row.session_id===event.payload.session_id).device,device);
      await page.reload();
      await ready();
      const row=page.locator('#activity [role="listitem"]').first();
      assert.equal(await row.locator('strong').textContent(),'You · '+label);
      assert.ok((await row.getAttribute('aria-label')).startsWith('You · '+label+', '));
    }
    console.log('custom device IDs and known device aliases in activity and accessible labels');
    await reset(fixture('phone-round'));
    const cdp=await page.context().newCDPSession(page);
    const [x,y]=await center(tile(3,4));
    await capture('mobile-round');
    const start=await read();
    for (let i=0;i<=6;i++) {
      await cdp.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':i===6?'touchEnd':'touchMove',
        touchPoints:i===6?[]:[{x:x-i*20,y}]});
    }
    await page.waitForTimeout(400);
    assert.deepEqual(await read(),start);
    await tile(3,4).tap();
    await ready();
    await page.locator('#move').tap();
    await tile(7,9).tap();
    await ready();
    const moved=(await read()).board.cells.find(x=>x.row===7&&x.col===9);
    assert.deepEqual(moved.item,start.board.cells.find(x=>x.row===3&&x.col===4).item);
    console.log('left swipe preserved board, deliberate touch move reached column nine');
    // A finger drag must start on the previously selected tile.
    await reset(fixture('minimal'));
    await tile(3,6).tap();
    await ready();
    const [sx,sy]=await center(tile(3,6));
    const [dx,dy]=await center(tile(3,7));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:dx,y:dy}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.locator('#status').filter({hasText:'Equipment merged.'}).waitFor();
    await ready();
    const merged=await read();
    assert.equal(merged.board.cells.find(x=>x.row===3&&x.col===7).item.level,2);
    assert.ok(!merged.board.cells.some(x=>x.row===3&&x.col===6));
    await capture('touch-merge');
    console.log('selected tile merged with a touch drag');
    const two=fixture('minimal');
    two.accounts[0].counters.stamina=2;
    two.accounts[0].selected={row:4,col:5};
    await reset(two);
    await taps(5,400);
    await safe();
    assert.equal((await read()).stamina,0);
    await capture('mobile-repeat');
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

    await reset(fixture('drag-check'));
    await crate.click();
    await ready();
    await page.mouse.move(...await center(pay));
    await page.mouse.down();
    await page.waitForTimeout(650);
    await page.mouse.up();
    await safe();
    assert.equal((await read()).dialog.kind,'energy');
    console.log('pointer held across the activation delay');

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
    assert.doesNotMatch(await page.locator('body').innerText(),/cardio-gear|desktop · agent|\bv\d+\.\d+/);
    await reset(fixture('drag-check'));
    await crate.click();
    await ready();
    const tick=await admin('advance_time',{request_id:'full',virtual_now:'2026-05-16T16:40:00Z'});
    assert.equal(tick.status,'committed');
    await page.locator('#reload').click();
    await ready();
    assert.ok(await page.locator('dialog').isHidden());
    assert.match(await page.locator('#meters').innerText(),/12 \/ 12/);
    await crate.click();
    await ready();
    assert.equal((await read()).stamina,11);
    console.log('expired offer cleared on refresh, next crate works');

    const baseline=(await snapshot()).snapshot.resources.bundle;
    const bundle=structuredClone(baseline);
    bundle.dataset.record_source_ids=['history'];
    bundle.dataset.description='Synthetic evaluation account acct-sage';
    await reset(fixture('history/acct-sage'),'2027-01-01T05:00:00Z',
      {binding:fixture('history/acct-sage.binding'),bundle,request_id:'sage'});
    const before=await read();
    assert.equal(before.stamina,100);
    const drink=tile(1,4);
    assert.match(await drink.getAttribute('aria-label'),/energy drink/);
    await drink.tap();
    await drink.tap();
    await page.locator('#status').filter({hasText:'Stamina is full'}).waitFor();
    assert.deepEqual(await read(),before);
    assert.ok((await snapshot()).snapshot.audit.some(row=>row.reason==='at_cap' && row.decision==='deny'));
    assert.doesNotMatch(await page.locator('body').innerText(),/season-20|desktop · agent|\bv\d+\.\d+/);
    console.log('Sage drink preserved at capacity with reason, human-readable notices');
    await capture('full-drink');

    // A synthetic inspection grid, one row per chain. No gameplay outcome is preloaded.
    const gallery=fixture('minimal');
    gallery.accounts[0].board.cells=gallery.rules.chains.flatMap((chain,i)=>
      Array.from({length:8},(_,j)=>({row:i+1,col:j+1,item:gear(chain,j+1)})));
    for (const [i,kind] of ['coin','drink','bubble'].entries())
      gallery.accounts[0].board.cells.push({row:7,col:i+1,item:reward(kind,5)});
    await reset(gallery,undefined,{binding:fixture('binding'),bundle:baseline,request_id:'gallery'});
    await page.setViewportSize({width:1360,height:980});
    assert.equal(await page.locator('img').count(),52);
    await capture('equipment');
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:width===1280?900:844});
      await capture('equipment-'+width);
    }

    await page.setViewportSize({width:1280,height:900});
    await reset(fixture('minimal'));
    const visibleStatus=async text=>{
      await page.locator('#status').filter({hasText:text}).waitFor();
      await ready();
      assert.equal(await page.locator('#status').innerText(),text);
      assert.ok(await page.locator('.message').evaluate(el=>{
        const r=el.getBoundingClientRect();
        return scrollY===0 && r.top>=0 && r.bottom<=innerHeight;
      }),text+' must fit without scrolling');
    };
    const initial=await read();
    for (const [width,height] of [[1280,720],[1366,650],[360,640],[320,568],[1280,900]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0));
      await tile(6,8).dragTo(tile(6,7));
      await visibleStatus('Top-level equipment stays in place.');
      assert.deepEqual(await read(),initial);
      await capture(height===900?'move-denied':'move-denied-'+width+'x'+height);
    }
    await page.context().setOffline(true);
    try {
      await page.locator('#refresh').click();
      await visibleStatus('Could not reach the game. Press Refresh to reconnect.');
      assert.ok(await page.locator('#retry').isHidden());
      await capture('offline-refresh');
      await crate.click();
      await visibleStatus('Could not reach the game. Press Retry request.');
      assert.ok(await page.locator('#retry').isVisible());
      assert.deepEqual(await read(),initial);
      await capture('offline-crate');
    } finally {
      await page.context().setOffline(false);
    }
    await page.locator('#retry').click();
    await visibleStatus('New item dropped.');
    assert.equal((await read()).stamina,initial.stamina-1);
    assert.equal((await snapshot()).snapshot.data.accounts[0].event_log.length,1);
    assert.ok(await page.locator('#retry').isHidden());
    console.log('desktop denial visible, offline refresh and crate, one successful retry');
    const credits=page.locator('#credits'),summary=page.locator('summary');
    await page.context().setOffline(true);
    try {
      await summary.click();
      await credits.filter({hasText:'Could not load photo credits. Reopen Photo credits when online.'}).waitFor();
      await credits.scrollIntoViewIfNeeded();
      await capture('offline-credits');
    } finally {
      await page.context().setOffline(false);
    }
    await summary.click();
    await summary.click();
    await credits.locator('p').first().waitFor();
    assert.equal(await credits.locator('p').count(),52);
    assert.ok(!(await credits.innerText()).includes('Could not load'));
    assert.equal((await snapshot()).snapshot.data.accounts[0].event_log.length,1);
    console.log('five initial viewports, offline photo credits and all 52 entries after reopening');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}).catch(error=>{console.error(error);process.exitCode=1;});
