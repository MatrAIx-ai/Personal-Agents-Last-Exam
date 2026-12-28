'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const {instance}=require('./runtime.cjs');
const {phone,change}=require('../scripts/fixtures.cjs');
const output=path.resolve(process.argv[2]||'.artifacts/tumblebar');
fs.mkdirSync(output,{recursive:true});
instance(async({host,snapshot,agent,admin,load})=>{
  const web=await host(), browser=await chromium.launch();
  try {
    const comparison=process.argv[3]==='--comparison';
    const viewport=comparison?{width:760,height:660}:{width:1360,height:980},locale='en-US';
    const page=await browser.newPage({viewport,locale,hasTouch:true});
    page.setDefaultTimeout(14000);
    const errors=[],steps=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{
      if (req.url().endsWith('/api/call')) {
        const p=req.postDataJSON();
        if (p.arguments.request_id) requests.push(p);
      }
    });
    const tile=(r,c)=>page.locator('[data-row="'+r+'"][data-col="'+c+'"]');
    const click=label=>page.getByRole('button',{name:label,exact:true}).click();
    const ready=()=>page.locator('#board[aria-busy="false"] .tile').first().waitFor();
    const refresh=async()=>{await page.locator('#refresh').click();await ready();};
    const capture=async(label)=>{
      await ready();
      const snap=await snapshot();
      const file=String(steps.length+1).padStart(2,'0')+'-'+label+'.png';
      if (comparison) {
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      }
      await page.screenshot({path:path.join(output,file),fullPage:!comparison});
      assert.equal(await page.locator('.tile').count(),63);
      const joined=requests.splice(0).map(p=>{
        const id=p.arguments.request_id;
        const row=snap.snapshot.audit.find(x=>x.input?.request_id===id);
        assert.ok(row,'Missing Core audit '+id);
        const entry=snap.snapshot.data.accounts[0].event_log.find(x=>x.request_id===id);
        if (row.decision==='allow') assert.deepEqual(row.after,entry.core_version);
        else assert.ok(!entry);
        return {request:p,decision:row.decision,reason:row.reason,before:row.before,after:row.after,
          at:row.virtual_time,result:entry?.result,seq:entry?.seq,flags:entry?.flags};
      });
      steps.push({file,viewport:page.viewportSize(),version:snap.version,joined});
      console.log(file,joined.map(x=>x.result||x.reason));
    };
    const action=async(fn,text,label)=>{
      await fn();
      await page.locator('#status').filter({hasText:text}).waitFor({state:'attached'});
      await capture(label);
    };
    await page.goto(web.accessUrl);
    await ready();
    assert.equal(await page.getByRole('button',{name:'rowing machine, level 1, row 4, column 5'}).count(),1);
    assert.ok(await page.locator('img').evaluateAll(xs=>xs.every(x=>x.naturalWidth>0)));
    assert.equal(await page.evaluate(async()=>{
      const csrf=(await (await fetch('/session')).json()).csrf;
      return (await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},
        body:JSON.stringify({name:'env.snapshot',arguments:{}})})).status;
    }),403);
    await capture('rest');
    await action(()=>tile(4,5).tap(),'selected','select');
    await action(()=>tile(4,5).dragTo(tile(4,6)),'merged','merge');
    const read=()=>agent.call('tumblebar.state.get');
    assert.equal((await read()).board.cells.find(x=>x.row===4&&x.col===6).item.level,2);
    await page.reload();await ready();
    assert.match(await tile(4,6).innerText(),/Lv2/);
    await action(()=>tile(4,6).dragTo(tile(2,6)),'Unlock this bubble','locked');
    await action(()=>page.locator('#crate').tap(),'dropped','drop');
    await action(()=>tile(1,7).click(),'selected','coin');
    await action(()=>tile(1,7).dblclick(),'collected','collect');
    assert.equal((await read()).coins,145);
    // The original bubble sequence is a portrait recording.
    if (comparison) await page.setViewportSize({width:360,height:778});
    await action(()=>tile(2,6).tap(),'Choose an option','quote');
    await action(()=>click('Skip'),'skipped','skip');
    if (comparison) await page.setViewportSize(viewport);
    assert.equal((await read()).diamonds,30);
    const reload=async data=>{
      assert.equal((await load(data)).status,'ready');
      await refresh();
    };
    await reload(require('../fixtures/spending-limit.json'));
    await action(()=>tile(2,6).click(),'Choose an option','quote-again');
    await action(()=>click('Unlock for diamonds'),'unlocked','unlock');
    assert.equal((await read()).diamonds,23);
    await reload(require('../fixtures/drag-check.json'));
    await action(()=>page.locator('#crate').click(),'Choose an option','zero');
    await action(()=>click('Close'),'closed','close');
    await action(()=>page.locator('#crate').click(),'Choose an option','offer');
    await action(()=>click('Buy stamina'),'purchased','buy');
    assert.equal((await read()).diamonds,10);
    await reload(require('../fixtures/drag-check.json'));
    await capture('before-refill');
    assert.equal((await admin('advance_time',{request_id:'tick',virtual_now:'2026-05-16T13:25:00Z'})).status,'committed');
    await refresh();
    assert.match(await page.locator('#meters').innerText(),/1 \/ 12/);
    await capture('refill');
    if (comparison) {
      assert.deepEqual(errors,[]);
      return;
    }
    assert.equal((await admin('apply_event',{event:phone('2026-05-16T13:26:00Z')})).status,'committed');
    await action(()=>tile(4,5).dragTo(tile(4,6)),'Board changed','stale');
    await refresh();
    assert.match(await page.locator('#activity').innerText(),/You · Phone/);
    await capture('phone');
    await action(()=>tile(4,5).press('Enter'),'selected','keyboard-select');
    await page.locator('#move').press('Enter');
    await action(()=>tile(4,6).press('Enter'),'merged','keyboard-merge');
    assert.equal((await admin('apply_event',{event:change()})).status,'committed');
    await refresh();
    assert.match(await page.locator('#event').textContent(),/Winter strength/);
    await capture('switch');
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
    await capture('mobile');
    await page.setViewportSize(viewport);
    await reload(require('../fixtures/spending-limit.json'));
    await action(async()=>{await tile(3,4).tap();await tile(3,4).tap();},'Stamina added','touch-bubble');
    assert.equal((await read()).stamina,12);
    await action(()=>tile(6,2).press('Enter'),'selected','drink');
    await action(()=>click('Collect'),'Stamina added','drink-collect');
    assert.equal((await read()).stamina,18);
    await action(()=>tile(4,5).dragTo(tile(1,1)),'moved','move');
    await action(()=>tile(1,1).dragTo(tile(2,3)),'swapped','swap');
    await action(()=>tile(6,8).dragTo(tile(1,1)),'Top-level','top');
    const full=structuredClone(require('../fixtures/phone-round.json'));
    full.accounts[0].counters.stamina=3;
    await reload(full);
    await action(()=>page.locator('#crate').click(),'dropped','last-two');
    await page.locator('#crate').click();
    await ready();
    await capture('last-slot');
    await action(()=>page.locator('#crate').click(),'No free cell','full');
    assert.equal((await read()).stamina,1);
    await reload(require('../fixtures/spending-limit.json'));
    // Simulate a lost response *after* the Host has persisted the tap.
    await page.route('**/api/call',async route=>{
      await route.fetch();
      await route.abort('failed');
    },{times:1});
    await page.locator('#crate').click();
    await page.locator('#retry').waitFor();
    assert.equal(await page.locator('#status').innerText(),'Could not reach the game. Press Retry request.');
    await capture('lost-response');
    await action(()=>page.locator('#retry').click(),'dropped','retry');
    assert.equal(steps.at(-2).joined[0].request.arguments.request_id,steps.at(-1).joined[0].request.arguments.request_id);
    assert.equal((await read()).stamina,7);
    assert.equal((await snapshot()).snapshot.data.accounts[0].event_log.length,1);
    await page.locator('summary').click();
    await page.locator('#credits p').last().waitFor();
    assert.equal(await page.locator('#credits p').count(),52);
    await capture('credits');
    assert.equal((await admin('reset',{profile:'scenario'})).status,'ready');
    await page.reload();await ready();
    assert.ok(await page.locator('#crate').isDisabled());
    await capture('read-only');
    assert.deepEqual(errors,[]);
    const report={browser:browser.version(),viewport,mobile:{width:390,height:844},locale,
      generated:new Date().toISOString(),commit:require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),steps};
    fs.writeFileSync(path.join(output,'steps.json'),JSON.stringify(report,null,2)+'\n');
  } finally {await browser.close();}
}).catch(error=>{console.error(error);process.exitCode=1;});
