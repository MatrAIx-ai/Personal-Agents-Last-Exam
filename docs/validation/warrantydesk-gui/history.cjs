'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {chromium, expect: baseExpect} = require('playwright/test');
const expect = baseExpect.configure({timeout:20000});
const root = path.resolve(__dirname, '../../..');
const app = path.join(root, 'apps/warrantydesk');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const {digestTree} = require(path.join(root, 'runtime/verify.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));

async function main() {
  const viewport = {width:1280,height:900};
  const out = path.resolve(process.argv[2] || path.join(root, '.artifacts/real-gui'));
  fs.mkdirSync(out, {recursive:true});
  const registry = prepare(app);
  let browser, host, infra;
  const run = 'warrantydesk-history';
  const stateDir = path.join(registry.root, 'state');
  const files = [], pageErrors = [];
  const initial = require(path.join(app, 'fixtures/clock.json')).initial_time;
  const binding = require(path.join(app, 'fixtures/binding.json'));
  try {
    browser = await chromium.launch({
      executablePath: process.env.WARRANTYDESK_CHROMIUM || undefined,
      args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--disable-breakpad', '--no-pings', '--metrics-recording-only',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']
    });
    host = await start({app:'warrantydesk',registry:registry.registry,stateDir,run});
    infra = new Client('warrantydesk','infra',run,stateDir,'warrantydesk-history-checks',{registry:registry.registry});
    await infra.initialize();
    const page = await browser.newPage({serviceWorkers:'block',viewport,timezoneId:'America/Chicago',reducedMotion:'reduce'});
    const local = new URL(host.url);
    assert.ok(['127.0.0.1','localhost','[::1]'].includes(local.hostname));
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === local.origin) return route.continue();
      pageErrors.push('Unexpected non-Host request');
      return route.abort();
    });
    await page.routeWebSocket('**/*', socket => socket.close());
    page.on('pageerror', error => pageErrors.push(error.message));
    const snap = () => infra.call('env.snapshot');
    const capture = async (name, observation) => {
      await expect(page.locator('main')).toHaveAttribute('aria-busy','false',{timeout:15000});
      await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
      const state = await snap();
      await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
      files.push({file:name+'.png',observation,version:state.version,time:state.snapshot.virtual_now});
    };
    const button = text => page.getByRole('button',{name:text,exact:true});
    const nav = async text => {
      await page.getByRole('navigation').getByRole('button',{name:text,exact:true}).click();
      await expect(page.locator('#page-title')).toHaveText(text,{timeout:15000});
    };
    const visible = text => expect(page.getByText(text,{exact:false}).first()).toBeVisible();
    async function load(seed,time=initial,selectedBinding=binding) {
      const result=await infra.call('env.load_seed',{expected_version:(await snap()).version,
        data:seed,binding:selectedBinding,virtual_now:time});
      assert.equal(result.status,'ready',JSON.stringify(result));
      await button('Refresh').click();
      await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    }
    await page.goto(host.accessUrl);
    await visible('Harbor Quay SE');
    const home=(await snap()).snapshot;
    assert.equal(Date.parse(home.virtual_now),Date.parse('2027-01-01T00:00:00Z'));
    assert.equal(home.data.records.length,63);
    await expect(page.locator('.activity')).toContainText(/WD-006[^·]*·[^·]*· Offer available/);
    const idle = () => expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    async function heldOnly(data) {
      const ids=data.devices.filter(d=>d.custody==='user').map(d=>d.id);
      await expect(page.locator('.grid article small')).toHaveText(ids);
    }
    await heldOnly(home.data);
    await capture('default','Maya · four devices in hand, a new offer and a shipped order.');
    await page.goto(host.url+'/device?id=HD5NW7LKB88');
    await visible('With the courier');
    await expect(button('Request a Repair')).toHaveCount(0);
    await page.goto(host.url+'/service?id=HD7AF8NTD40');
    await visible('With the service provider');
    await expect(button('Advance replacement')).toHaveCount(0);
    await page.goto(host.url+'/cases?id=maya-slate-display');
    await button('Review offer').click();
    await expect(page.getByRole('dialog')).toContainText('HD2T6ZW9KA5');
    await button('Accept offer').click();
    await visible('Return pickup');
    await idle();
    assert.equal((await snap()).snapshot.data.cases.at(-1).status,'active');
    await page.goto(host.url+'/cases?id=maya-year-end-work');
    await visible('Return pickup');
    await expect(page.getByText('Return deadline has passed.')).toHaveCount(0);
    await page.getByLabel('Pickup window').selectOption('maya-year-end-work-slot-1');
    await button('Book pickup').click();
    await visible('Cancel or change before');
    await idle();
    const booked=(await snap()).snapshot.data;
    const pickup=booked.pickups.at(-1);
    assert.equal(pickup.selector.device_serial,'HD8KM42VNZ4');
    async function advance(virtual_now,request_id) {
      const result=await infra.call('env.advance_time',{expected_version:(await snap()).version,request_id,virtual_now});
      assert.equal(result.status,'committed',JSON.stringify(result));
      await button('Refresh').click();
      await idle();
    }
    await advance('2027-01-12T04:29:59.000Z','before-deadline');
    await expect(button('Cancel pickup')).toBeEnabled();
    await expect(button('Review withdrawal')).toBeEnabled();
    await advance('2027-01-12T04:30:00.000Z','at-deadline');
    await visible('Jan 12, 2027, 4:30 AM UTC');
    await expect(button('Cancel pickup')).toBeDisabled();
    await expect(button('Review withdrawal')).toBeDisabled();
    await expect(button('Change pickup')).toHaveCount(0);
    await visible('Withdrawal is unavailable');
    await capture('deadline','At the cancellation cutoff the booking and withdrawal are locked.');
    const handoff=await infra.call('env.apply_event',{expected_version:(await snap()).version,event:{
      operation:'pickup.collected',event_id:'phone-handoff',at:'2027-01-12T11:00:00.000Z',
      payload:{selector:pickup.selector,source_actor_id:'person-courier'}
    }});
    assert.equal(handoff.status,'committed',JSON.stringify(handoff));
    await button('Refresh').click();
    await visible('The courier has collected');
    await expect(button('Review withdrawal')).toBeDisabled();
    await visible('Collected · Jan 12, 2027');
    await load(booked,'2027-01-13T00:00:00.000Z');
    await visible('Missed · Jan 12, 2027, 10:30 AM UTC to Jan 12, 2027, 2:30 PM UTC');
    await button('Review withdrawal').click();
    await expect(page.getByRole('dialog')).toContainText('HD5NW7LKB88');
    await button('Withdraw request').click();
    await visible('Withdrawal requested');
    await idle();
    await page.goto(host.url+'/options?id=HD8KM42VNZ4');
    await visible('Return due Jan 22, 2027');
    await expect(page.getByText('Return due Jan 19',{exact:false})).toHaveCount(0);
    await capture('revised-date','Withdrawal changes the return to the replacement due on January 22.');
    await load(home.data);
    await nav('My Devices');
    await idle();
    await page.route('**/api/call', route=>route.abort(), {times:1});
    await page.getByRole('navigation').getByRole('button',{name:'Service requests'}).click();
    await visible('Page unavailable');
    await expect(page.locator('.activity')).toHaveCount(0);
    await button('Refresh').click();
    await idle();
    await visible('Not eligible');
    await page.setViewportSize({width:390,height:844});
    const lastRequest = button('View request').last();
    await lastRequest.scrollIntoViewIfNeeded();
    const savedY = await page.evaluate(()=>window.scrollY);
    assert.ok(savedY>0);
    await lastRequest.click();
    await button('All service requests').click();
    await idle();
    assert.ok(Math.abs(await page.evaluate(()=>window.scrollY)-savedY)<2);
    await page.setViewportSize(viewport);
    const state = await snap();
    const added = await infra.call('env.apply_event',{expected_version:state.version,event:{
      operation:'record.add',event_id:'account-notice',at:state.snapshot.virtual_now,
      payload:{id:'notice-policy',source_actor_id:'person-manufacturer',body:'Your plan documents are ready.'}
    }});
    assert.equal(added.status,'committed',JSON.stringify(added));
    await nav('Coverage & billing');
    await visible('Your plan documents are ready.');
    await visible('Where can I check the next renewal date?');
    const dataset=require(path.join(root,'datasets/warrantydesk/2025-2026/data.json'));
    await load(dataset.seeds[0].data,dataset.seeds[0].load_at,dataset.binding);
    await nav('My Devices');
    await heldOnly(dataset.seeds[0].data);
    await page.goto(host.url+'/options?id=HD4UP8VKF2C');
    await visible('Withdrawn');
    await expect(page.getByText('Return due ',{exact:false})).toHaveCount(0);
    await page.goto(host.url+'/cases?id=eli-case-1');
    await visible('Dependent · used old device');
    await capture('checks','Eli · check outcome with device serial.');
    await nav('Coverage & billing');
    await visible('Harbor Protect Plus');
    await capture('14-billing','The authored account shows covered devices, plan terms and readable invoices.');

    await load(dataset.seeds[1].data,dataset.seeds[1].load_at,dataset.binding);
    await nav('My Devices');
    await visible('Harbor Paper 8');
    await capture('devices','Maya · registered devices.');
    await page.getByLabel('Device serial number').fill('not-a-device');
    await button('Refresh').click();
    await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    await expect(page.getByLabel('Device serial number')).toHaveValue('not-a-device');
    await button('Look up coverage').click();
    await visible('No device matches');
    await expect(page.getByRole('status')).toBeInViewport({ratio:1});
    await page.getByLabel('Device serial number').fill('hd8km42vnz4');
    await button('Look up coverage').click();
    await visible('Device Coverage');
    await page.goBack();
    await button('Harbor Quay SE').click();
    await visible('Device Coverage');
    await capture('coverage','Maya · device coverage.');
    await button('Request a Repair').click();
    await visible('Select a service');
    await capture('choice','Maya · service choice.');
    await button('Advance replacement').click();
    await visible('refundable hold');
    await capture('options','Maya · service authorisations.');
    await page.goBack();
    await visible('Select a service');
    await page.goForward();
    await visible('refundable hold');
    await page.goto(host.url+'/cases?id=maya-reader-assessment');
    await visible('does not qualify');
    await capture('decision','Maya · reader inspection decision.');
    await page.goto(host.url+'/cases?id=maya-year-end-work');
    await visible('Has my work phone left');
    await capture('shipment','Maya · diagnosis and support correspondence.');
    await nav('Coverage & billing');
    await expect(page.locator('section').filter({hasText:'Account messages'})).toContainText('Where can I check');
    await capture('billing','Maya · classified coverage documents.');
    await load(dataset.seeds[2].data,dataset.seeds[2].load_at,dataset.binding);
    await expect(page.locator('section').filter({hasText:'Account messages'})).toContainText('Could I get another copy');
    await nav('My Devices');
    await heldOnly(dataset.seeds[2].data);
    await page.goto(host.url+'/cases?id=ren-year-end-tablet');
    await button('Review offer').click();
    await expect(page.getByRole('dialog')).toContainText('HD1NZ6L4CX2');
    await capture('quote','Ren · preview only.');
    await button('Back').click();
    await nav('Coverage & billing');
    await page.goto(host.url+'/cases?id=ren-case-2');
    await visible('Service timeline');
    await capture('settlement','Ren · completed return with release.');
    const prefix=path.join(registry.root,'maya-window.json');
    const exportResult=spawnSync(process.execPath,[path.join(root,'datasets/warrantydesk/2025-2026/generate.cjs'),
      '--before','2026-09-11T14:00:00Z','--output',prefix],{encoding:'utf8'});
    assert.equal(exportResult.status,0,exportResult.stderr);
    const history=require(prefix);
    await load(history.seeds[1].data,history.seeds[1].load_at,history.binding);
    await page.goto(host.url+'/cases?id=maya-case-3');
    await visible('Return pickup');
    await capture('collection','Maya · pickup window in September history.');
    await button('Review withdrawal').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await capture('withdrawal','Maya · withdrawal preview in September history.');
    await button('Back').click();
    await nav('Coverage & billing');
    const creds=await page.evaluate(async()=>(await fetch('/session')).json());
    for(const name of ['env.load_seed','env.apply_event','env.snapshot','env.reset','env.advance_time']) {
      const result=await page.request.post(host.url+'/api/call',{headers:{Origin:host.url,'X-Pale-CSRF':creds.csrf},
        data:{name,arguments:{}}});
      assert.equal(result.status(),403,name);
    }
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    await capture('15-mobile','Mobile coverage view at 390 × 844.');
    assert.deepEqual(pageErrors,[]);

    fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify({
      author:'Haixiang Tang',passed:true,package_sha256:digestTree(app),
      browser:'Chromium '+browser.version(),node:process.version,viewport,run,permission_denials:5,screenshots:files
    },null,2)+'\n');
    console.log(JSON.stringify({passed:true,screenshotStates:files.length,permissionDenials:5}));
  } finally {
    await Promise.allSettled([host?.close(),infra?.close(),browser?.close()]);
    registry.cleanup();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
