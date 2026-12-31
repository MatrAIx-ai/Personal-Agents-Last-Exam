'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {chromium} = require('playwright');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');
const {importHistory,checkBaseline} = require('../src/history-package.cjs');
const {nextAction} = require('../scripts/demo-driver.cjs');
const registry = path.resolve(__dirname,'../registry.json');
const out = path.resolve(__dirname,'../../../.artifacts/lyft/rider');
const run = 'lyft-rider-check';
async function test() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(),'lyft-rider-'));
  fs.mkdirSync(out,{recursive:true});
  const infra = new Client('lyft','infra',run,stateDir,'lyft-rider-test',{registry,initialProfile:'sandbox'});
  const agent = new Client('lyft','agent',run,stateDir,'lyft-rider-agent',{registry});
  const snap = () => infra.call('env.snapshot');
  const view = () => agent.call('lyft.view.get');
  const report = {passed:false, checks:[], screenshots:[]};
  const check = (label,ok) => {assert.ok(ok,label);report.checks.push(label)};
  let host,browser,page;
  try {
    await infra.initialize();
    const loaded=await importHistory(infra,{city:'chicago'});
    check('Independent history import',loaded.trips===336 && loaded.receipts===312);
    const baseline=(await snap()).snapshot;
    checkBaseline(baseline,'chicago');
    assert.throws(()=>checkBaseline(baseline,'chicago','2026-01-01T00:00:00Z'),/cutoff/);
    check('Runtime refuses a conflicting history cutoff',true);
    await agent.initialize();
    host = await start({app:'lyft',registry,run,stateDir});
    browser = await chromium.launch();
    page = await browser.newPage({viewport:{width:1440,height:980}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      if (new URL(r.request().url()).origin===new URL(host.accessUrl).origin) return r.continue();
      errors.push(r.request().url());return r.abort();
    });
    const click = name=>page.getByRole('button',{name,exact:true}).click();
    const shot = async name=>{
      const file=name+'.png';
      await page.screenshot({path:path.join(out,file),fullPage:true});
      report.screenshots.push(file);
    };
    const sync = async () => {
      const {version}=await snap();
      await page.waitForFunction(v=>document.querySelector('#app').dataset.version===v.epoch+':'+v.revision,version);
    };
    const initial=(await snap()).snapshot.data;
    const url=new URL(host.accessUrl);url.searchParams.set('welcome','1');
    await page.goto(url.href);await page.locator('#welcome:visible').waitFor();
    check('Simulated phone only',!await page.locator('.demo-phone input').isEditable());
    await shot('sign-in');
    await page.setViewportSize({width:375,height:812});
    check('Mobile sign-in fits',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('mobile-sign-in');
    await page.setViewportSize({width:1440,height:980});
    await page.getByText('Continue as demo rider').click();
    await page.locator('#map[data-basemap=chicago]').waitFor();await shot('booking');
    await click('Ride history');await page.locator('[data-trip-id]').first().waitFor();
    check('GUI lists all imported trips',(await page.locator('[data-testid=history-summary]').innerText()).includes('336 trips'));
    await shot('history');
    await click('Export');
    check('Empty exports are disabled',await page.isDisabled('#download-report'));
    const selectFirst = async () => {
      const box = page.locator('.export-row input').first();
      await box.check();
      return box.inputValue();
    };
    const first = await selectFirst();
    await click('Next');
    const second = await selectFirst();
    await shot('export');
    const batch=page.waitForEvent('download');
    await page.click('#download-report');
    const html=fs.readFileSync(await (await batch).path(),'utf8');
    check('Report includes exactly the two selected receipts across pages',
      first!==second && html.includes(first+' ·') && html.includes(second+' ·') && html.split('<article>').length===3);
    await click('Done');
    const previous=initial.trips.find(t=>t.status==='completed');
    await page.fill('#history-search',previous.id);
    await click('Search history');await page.locator('[data-trip-id="'+previous.id+'"]').click();
    await click('View receipt');
    const record=await agent.call('lyft.receipts.get',{id:previous.receipt_id});
    check('GUI and MCP expose the same historical receipt',(await page.locator('#receipt-content').innerText()).includes(record.receipt.id));
    await click('Close receipt');await click('Book another ride');await click('See rides');
    await page.locator('[data-product=standard][aria-checked=true]').waitFor();
    const q=(await view()).quotes.at(-1);
    const options=await agent.call('lyft.rides.options',{origin_id:q.origin_id,destination_id:q.destination_id});
    assert.equal(options.status,'ok',JSON.stringify(options).slice(0,160));
    assert.equal(options.items.length,6);
    for (const o of options.items) {
      const row=await page.locator('[data-product="'+o.ride_type+'"]').innerText();
      check(o.name+' fare and ETA agree with MCP',row.includes('$'+(o.fare_cents/100).toFixed(2))&&row.includes(o.pickup_eta_s/60+' min pickup'));
    }
    await shot('options');
    await page.locator('[data-product=priority]').click();
    await page.locator('[data-product=priority][aria-checked=true]').waitFor();
    await page.click('#confirm-ride');
    await click('Change pickup');
    await click('See rides');
    await page.locator('[data-product=priority][aria-checked=true]').waitFor();
    check('Editing pickup retains an eligible choice',(await view()).quotes.at(-1).ride_type==='priority');
    await click('Schedule');await click('Next');
    await page.locator('[data-product=standard][aria-checked=true]').waitFor();
    check('Changing to a scheduled ride explains the on-demand fallback',
      (await page.innerText('#notice')).includes('Priority Pickup') && await page.isDisabled('[data-product=priority]'));
    await click('Edit time');await click('Clear · Now');
    await page.locator('[data-product=priority]:enabled').waitFor();
    await page.locator('[data-product=priority]').click();
    await page.locator('[data-product=priority][aria-checked=true]').waitFor();
    const before=await snap();
    await page.click('#confirm-ride');
    await page.locator('#pickup-dialog[open]').waitFor();
    const event={event_id:'busy',at:before.snapshot.virtual_now,operation:'lyft.supply.set',payload:{ride_type:'priority',available:false}};
    const args={event,expected_version:before.version};
    check('Agent cannot manipulate supply',(await agent.call('env.apply_event',args)).status==='permission_denied');
    assert.equal((await infra.call('env.apply_event',args)).status,'committed');
    await sync();
    await click('Confirm and request');
    await page.locator('#notice').filter({hasText:'This ride changed'}).waitFor();
    check('Stale confirmation cannot create a ride',(await view()).trips.length===336);
    await shot('stale-confirmation');
    check('Unavailable selection cannot be booked',await page.isDisabled('#confirm-ride')&&await page.isDisabled('[data-product=priority]'));
    await page.locator('[data-product=wait_save]').click();
    await page.locator('[data-product=wait_save][aria-checked=true]').waitFor();
    await page.setViewportSize({width:390,height:844});
    await page.locator('#panel .fare-details summary').click();
    check('Wait & Save discount is visible',(await page.locator('#panel .fare-details').innerText()).includes('-$'));
    check('Mobile layout fits',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('mobile-options');
    await page.click('#confirm-ride');
    await page.locator('#pickup-dialog[open]').waitFor();
    check('Pickup review does not book a ride',(await view()).trips.length===336);
    await page.fill('#pickup-note','East entrance <demo>');
    await shot('confirm');
    await click('Confirm and request');
    await page.locator('[data-status=requested]').waitFor();
    const booked = await view();
    check('Only the requested ride receives pickup instructions',
      booked.trips.at(-1).pickup_note==='East entrance <demo>' && (await page.innerText('.pickup-note')).includes('<demo>'));
    const accepted=booked.quotes.at(-1);
    for(let i=0;i<6;i++) {
      const s=await snap(),action=nextAction(s.snapshot,'completed');
      if (!action) break;
      const payload=action.args.event.payload;
      delete payload.trip_id;payload.selector='current_unfinished';
      assert.equal((await infra.call(action.name,{...action.args,expected_version:s.version})).status,'committed');
      if(payload.status==='matched'){await sync();await shot('matched');}
    }
    await page.locator('[data-status=completed]').waitFor();
    const result=await view();
    check('Only the accepted Wait & Save quote is settled',result.trips.length===337&&result.receipts.length===313&&result.receipts.at(-1).amount_cents===accepted.fare_cents&&accepted.ride_type==='wait_save');
    await shot('completed');
    await click('Tip driver');
    await page.fill('#tip-amount','100');
    check('Excess tips cannot be submitted',await page.locator('#preference-dialog button[type=submit]').isDisabled());
    await click('$3.00');
    await shot('tip');
    await page.locator('#preference-dialog button[type=submit]').click();
    await page.locator('#panel').getByText('Driver tip',{exact:true}).waitFor();
    const tipped=(await agent.call('lyft.receipts.get',{id:result.receipts.at(-1).id})).receipt;
    check('GUI and MCP share one tipped receipt',tipped.amount_cents===accepted.fare_cents+300&&tipped.tip_cents===300&&
      (await page.getByRole('button',{name:'Tip driver'}).count())===0);
    await shot('tipped');
    await click('View receipt');
    const download=page.waitForEvent('download'); await click('Download receipt');
    const saved=await download;
    const single=fs.readFileSync(await saved.path(),'utf8');
    check('Receipt export includes the accepted discount and tip',single.includes('Wait &amp; Save discount')&&single.includes('Driver tip')&&!single.includes('East entrance'));
    await click('Close receipt');
    assert.equal((await infra.call('env.reset',{expected_version:(await snap()).version})).status,'ready');
    await sync();
    assert.deepEqual((await snap()).snapshot.data,initial);
    check('Reset restores all original records and product availability',!(await view()).unavailable_products.length);
    assert.deepEqual(errors,[]);report.passed=true;
  } catch(error) {
    report.error=error.stack;
    await page?.screenshot({path:path.join(out,'error.png'),fullPage:true}).catch(()=>{});
    throw error;
  } finally {
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    await browser?.close();await host?.close();await agent.close();await infra.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
  console.log('PASS',report.checks.length,'rider checks');
}
test().catch(e=>{ console.error(e);process.exitCode=1 });
