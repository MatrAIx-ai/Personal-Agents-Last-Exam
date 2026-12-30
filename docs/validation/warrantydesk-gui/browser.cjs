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
  const out = path.resolve(process.argv[2] || path.join(root, '.artifacts/warrantydesk-gui'));
  fs.mkdirSync(out, {recursive:true});
  const registry = prepare(app);
  let browser, host, infra;
  const run = 'warrantydesk-browser';
  const stateDir = path.join(registry.root, 'state');
  const files = [], pageErrors = [];
  const data = () => structuredClone(require(path.join(app, 'fixtures/minimal.json')));
  const initial = require(path.join(app, 'fixtures/compact-clock.json')).initial_time;
  const binding = require(path.join(app, 'fixtures/binding.json'));
  try {
    browser = await chromium.launch({
      executablePath: process.env.WARRANTYDESK_CHROMIUM || undefined,
      args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--disable-breakpad', '--no-pings', '--metrics-recording-only',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']
    });
    host = await start({app:'warrantydesk',registry:registry.registry,stateDir,run});
    infra = new Client('warrantydesk','infra',run,stateDir,'warrantydesk-browser-checks',{registry:registry.registry});
    await infra.initialize();
    const page = await browser.newPage({serviceWorkers:"block",viewport,timezoneId:'America/Chicago',reducedMotion:'reduce'});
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
    const read = async () => (await snap()).snapshot.data;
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
    const status = async text => {
      await expect(page.getByRole('status')).toContainText(text);
      await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    };
    const slot = value => page.getByRole('combobox',{name:'Pickup window'}).selectOption(value);
    async function load(seed,time=initial,selectedBinding=binding) {
      const result=await infra.call('env.load_seed',{expected_version:(await snap()).version,
        data:seed,binding:selectedBinding,virtual_now:time});
      assert.equal(result.status,'ready',JSON.stringify(result));
      await button('Refresh').click();
      await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    }
    let counter=0;
    async function event(operation,payload,at) {
      const before=await snap();
      const result=await infra.call('env.apply_event',{expected_version:before.version,event:{
        event_id:'browser-event-'+ ++counter,operation,payload,at:at??before.snapshot.virtual_now
      }});
      assert.equal(result.status,'committed',JSON.stringify(result));
    }

    await page.goto(host.accessUrl);
    await visible('Harbor Quay SE');
    await load(data());
    await nav('Service requests');
    await button('View request').click();
    await visible('Offer available');
    await capture('01-request','Service request and current eligibility.');
    await button('Review offer').click();
    await expect(page.getByRole('dialog')).toContainText('$300.00');
    assert.equal((await read()).postings.length,0);
    await capture('02-accept-preview','Displayed authorisation and due date before acceptance.');
    // Core commits, but the browser never receives the reply. Retry the same request.
    await page.route('**/api/call', async route => {
      const response = await route.fetch();
      assert.equal((await response.json()).status, 'committed');
      await route.abort();
    }, {times: 1});
    await button('Accept offer').click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('may have gone through');
    await button('Accept offer').click();
    await status('Replacement ordered');
    assert.equal((await read()).postings.length, 1);
    assert.equal((await read()).postings.at(-1).kind,'authorization');
    await capture('03-accepted','Accepted order and actual authorisation read back from Core.');
    await page.reload();
    await visible('In progress');
    await button('Review withdrawal').click();
    await expect(page.getByRole('dialog')).toContainText('Nothing needs to be sent back');
    await capture('04-withdraw-preview','Before dispatch, withdrawal requires no physical return.');
    await button('Withdraw request').click();
    await status('Withdrawal recorded');
    assert.equal((await read()).cases[0].hold_status,'release_pending');
    await capture('05-withdrawn','Release requested, with the actual release still outstanding.');
    await event('hold.released',{case_id:'case-1',reason:'cancelled_before_dispatch',source_actor_id:'person-manufacturer'});
    await button('Refresh').click();
    await button('Close request').click();
    await status('Service request closed');
    await button('All service requests').click();
    await visible('No request in progress');
    await capture('06-empty','The journal retains the closed request and has no active request.');

    const denied=data();
    denied.offers[0].eligible=false;
    denied.offers[0].hold_amount_cents=0;
    denied.cases[0].replacement_serial=denied.cases[0].old_serial;
    denied.devices=denied.devices.filter(device=>device.id===denied.cases[0].old_serial);
    await load(denied);
    await button('View request').click();
    await visible('No replacement, hold or return is due');
    await expect(button('Review offer')).toHaveCount(0);
    assert.equal((await read()).devices.length,1);
    await capture('07-ineligible','No offered replacement, authorisation or pickup follows a refusal.');
    await button('All service requests').click();

    const limited=data();
    limited.slots[0].capacity=0;
    limited.slots.push({id:'slot-27',courier_actor_id:'person-courier',capacity:1,
      start_at:'2027-02-27T10:00:00-06:00',end_at:'2027-02-27T12:00:00-06:00',
      book_before:'2027-02-27T08:00:00-06:00',cancel_before:'2027-02-27T07:00:00-06:00'});
    await load(limited);
    await button('View request').click();
    await button('Review offer').click();
    await button('Accept offer').click();
    await status('Replacement ordered');
    await event('replacement.dispatched',{case_id:'case-1',replacement_serial:'NEW-42',
      source_actor_id:'person-manufacturer'},'2027-02-22T14:48:05-06:00');
    await event('replacement.delivered',{case_id:'case-1',replacement_serial:'NEW-42',
      source_actor_id:'person-courier'},'2027-02-23T10:13:11-06:00');
    await button('Refresh').click();
    await visible('Replacement delivered');
    const agent=new Client('warrantydesk','agent',run,stateDir,'device-checks',{registry:registry.registry});
    await agent.initialize();
    try {
      const result=await agent.call('warrantydesk.verification.request',{case_id:'case-1',
        device_serial:'NEW-42',kind:'independent_work_login',expected_version:(await snap()).version,request_id:'check-work'});
      assert.equal(result.status,'committed');
      const q=result.value.item;
      await event('verification.reply',{selector:q.selector,source_actor_id:q.source_actor_id,
        status:'performed',result:{success:true,used_old_device:true}});
      await button('Refresh').click();
      await visible('NEW-42 · Dependent · used old device');
    } finally { await agent.close(); }
    await capture('08-delivered','Shipping and actual replacement delivery are distinct timeline entries.');
    await slot('slot-25');
    await button('Book pickup').click();
    await status('That pickup window is full');
    assert.equal((await read()).pickups.length,0);
    await capture('09-slot-full','Native booking fails atomically when capacity is exhausted.');

    await slot('slot-26');
    await page.setViewportSize({width:390,height:844});
    await button('Refresh').click();
    await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    await expect(page.getByRole('combobox',{name:'Pickup window'})).toHaveValue('slot-26');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize(viewport);
    await button('Book pickup').click();
    await status('Pickup booked');
    await capture('10-pickup','The booked collection window appears on the return page.');
    await slot('slot-27');
    await button('Change pickup').click();
    await status('Pickup changed');
    const changed=(await read()).pickups;
    assert.equal(changed.at(-2).status,'cancelled');
    assert.equal(changed.at(-1).slot_id,'slot-27');
    await capture('10b-rescheduled','Rescheduling creates a new pickup and preserves the earlier cancellation.');
    await button('Cancel pickup').click();
    await status('Pickup cancelled');
    assert.equal((await read()).pickups.at(-1).status,'cancelled');
    await slot('slot-26');
    await button('Book pickup').click();
    await status('Pickup booked');
    await button('Request erasure confirmation').click();
    await status('No erasure has been recorded');
    await expect(button('Cancel erasure confirmation')).toBeHidden();
    await expect(page.getByRole('status')).toBeInViewport({ratio:1});
    const check=(await read()).requests.at(-1);
    assert.equal((await read()).devices[0].erased,false);
    await capture('11-preparation','A requested erasure is pending and does not count as completed.');
    await event('verification.reply',{selector:check.selector,source_actor_id:check.source_actor_id,
      status:'performed',result:{success:true,used_old_device:false}});
    await button('Refresh').click();
    await visible('Erasure confirmation recorded');
    const pickup=(await read()).pickups.at(-1);
    await event('pickup.collected',{selector:pickup.selector,source_actor_id:'person-courier'},'2027-02-26T15:43:18-06:00');
    await event('return.received',{selector:pickup.selector,source_actor_id:'person-manufacturer'},'2027-02-28T12:13:51-06:00');
    await button('Refresh').click();
    await visible('Authorisation release requested');
    await capture('12-return-received','Receipt and release request recorded, with funds still held.');
    await event('hold.released',{case_id:'case-1',return_mode:'original_return',device_serial:'OLD-17',
      source_actor_id:'person-manufacturer'},'2027-03-01T09:16:42-06:00');
    await button('Refresh').click();
    await visible('Authorisation released');
    assert.equal((await read()).postings.at(-1).kind,'release');
    await capture('13-release','Provider release updates the current amount held to zero.');

    const dataset=require(path.join(root,'datasets/warrantydesk/2025-2026/data.json'));
    await load(dataset.seeds[0].data,dataset.seeds[0].load_at,dataset.binding);
    await nav('Coverage & billing');
    await visible('Harbor Protect Plus');
    await capture('14-billing','The authored account shows covered devices, plan terms and readable invoices.');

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
    const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();
    fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify({
      author:'Haixiang Tang',passed:true,revision,package_sha256:digestTree(app),
      browser:'Chromium '+browser.version(),node:process.version,viewport,run,permission_denials:5,screenshots:files
    },null,2)+'\n');
    console.log(JSON.stringify({passed:true,screenshotStates:files.length,permissionDenials:5}));
  } finally {
    await Promise.allSettled([host?.close(),infra?.close(),browser?.close()]);
    registry.cleanup();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
