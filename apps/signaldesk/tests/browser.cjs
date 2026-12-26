'use strict';
// Run from a full checkout with its pinned Playwright dev dependency installed.
// A locally installed playwright-core works with an existing Chrome binary.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {start}=require(path.join(runtime,'web/server.cjs'));
const {Client}=require(path.join(runtime,'client.cjs'));
async function main(){
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'signaldesk-web-'));
  const registry=path.resolve(__dirname,'../registry.json'),run='acceptance';
  let host,browser,infra;
  try{
    host=await start({app:'signaldesk',registry,run,stateDir});
    infra=new Client('signaldesk','infra',run,stateDir,'signaldesk-verification',{registry});await infra.initialize();
    browser=await chromium.launch({headless:true,...(process.env.SIGNALDESK_BROWSER?{executablePath:process.env.SIGNALDESK_BROWSER}:{})});
    const mobile=process.env.SIGNALDESK_MOBILE==='1';
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:Number(process.env.SIGNALDESK_WIDTH||1366),height:900}});
    const failures=[];
    page.on('pageerror',error=>failures.push(error.message));
    page.on('response',response=>{if(response.status()>=400)failures.push(response.url());});
    async function shot(name){
      await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
      assert(await page.locator('main img').count()>0,'Missing illustration: '+name);
      if(mobile)assert.deepEqual(await page.locator('main *').evaluateAll(nodes=>nodes.filter(n=>!n.closest('thead')&&n.clientWidth&&n.scrollWidth>n.clientWidth+2&&n.tagName!=='SELECT'&&n.tagName!=='INPUT').map(n=>n.className||n.tagName)),[],name);
      if(!process.env.SIGNALDESK_SHOTS)return;
      await page.evaluate(()=>document.fonts.ready);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Viewport overflow: '+name);
      const dest=path.resolve(process.env.SIGNALDESK_SHOTS);fs.mkdirSync(dest,{recursive:true});
      await page.screenshot({path:path.join(dest,name+(mobile?'-mobile':'')+'.jpg'),fullPage:true,type:'jpeg',quality:76});
    }
    page.setDefaultTimeout(10000);
    const click=async name=>{
      await page.locator('.app-shell[aria-busy="false"]').waitFor();
      await page.getByRole('button',{name,exact:true}).click();
      await page.locator('.app-shell[aria-busy="false"]').waitFor();
    };
    const visible=text=>page.getByText(text,{exact:true}).first().waitFor();
    const ready=async name=>{
      await page.getByRole('heading',{name,exact:true}).waitFor();
      await page.locator('.app-shell[aria-busy="false"]').waitFor();
    };
    const view=async name=>{
      if(await page.locator('#menu').isVisible() && !await page.locator('nav').isVisible())
        await page.getByRole('button',{name:'Menu',exact:true}).click();
      await page.getByRole('link',{name,exact:true}).click();
      await ready(name);
    };
    const read=async(name)=>(await host.client.call('signaldesk.'+name,{})).details;
    const snapshot=()=>infra.call('env.snapshot');
    const admin=async(name,args)=>{const r=await infra.call(name,{expected_version:(await snapshot()).version,...args});assert.ok(['ready','committed'].includes(r.status),JSON.stringify(r));return r;};
    await page.goto(host.accessUrl);await visible('Lee');
    assert.equal((await read('account')).usage.length,require('../fixtures/default.json').usage.length);
    await shot('account-smoke');
    const samActivity=page.getByText('See activity for Sam',{exact:true});
    await samActivity.click();
    const samUsage=(await read('account')).usage.filter(u=>u.line_id==='line-02'&&u.occurred_at.startsWith('2026-11'));
    const days=new Set(samUsage.map(u=>u.occurred_at.slice(0,10)));
    assert(days.size>0);
    const daily=samActivity.locator('..').locator('tbody tr');
    assert.equal(await daily.count(),days.size);
    for(const day of days)assert.equal(await daily.filter({hasText:day}).count(),1);
    await shot('member-activity');
    await view('Compare plans');await visible('Unlimited Premium');await shot('catalog');
    assert.equal(await page.getByLabel('Observation month').inputValue(),'2026-11');
    for(const people of [1,2,3,4,5,6]){
      await click(String(people));
      assert.equal(await page.locator('.people [aria-pressed=true]').innerText(),String(people));
    }
    await page.locator('.tier summary').first().click();
    await page.getByText('Published high-speed data: 100 GB per person.').waitFor();
    await click('Compare all features');
    await page.getByLabel('Compare plan 3').selectOption('global');
    await page.getByLabel('Compare plan 2').selectOption('basic');
    await click('2');await visible('$110');await click('3');
    await page.getByLabel('Compare plan 1').selectOption('basic');
    await page.getByLabel('International destination').selectOption('France');
    await visible('France · $0.20/min · Texts included');
    await page.getByLabel('Observation month').selectOption('2025-01');
    await page.getByText('View 27 phones',{exact:true}).click();await visible('Price unavailable');
    assert.equal((await read('catalog')).plans.length,3);
    await view('Manage plan');await page.getByLabel('New plan').selectOption('global');await shot('plan-01-select');await click('Preview plan change');await shot('plan-02-review');
    await page.reload();await ready('Manage plan');await visible('Review change');assert.equal((await read('plan')).pending,null);await click('Confirm change');
    await page.getByRole('status').filter({hasText:'Confirmed'}).waitFor();await shot('plan-03-confirmed');
    await page.reload();await ready('Manage plan');await page.locator('p').filter({hasText:'Pending change to Unlimited Premium'}).waitFor();
    assert.equal((await read('plan')).pending.plan_id,'global');
    await shot('plan-04-reloaded');await view('Roaming passes');await shot('pass-01-empty');
    await page.getByLabel('Check coverage').selectOption('JP');
    await visible('Japan is covered by World.');
    await shot('pass-coverage-lookup');
    await click('Choose World');
    assert.equal(await page.getByLabel('Destination').inputValue(),'JP');
    assert.equal(await page.getByLabel('Pass product').inputValue(),'world');
    await page.getByLabel('Pass product').selectOption('regional');
    await page.getByLabel('Mobile line').selectOption('line-02');
    await page.getByLabel('Destination').selectOption('JP');
    await click('Preview new pass');await visible('Choose a UTC start time.');await shot('pass-02-missing');
    await page.getByLabel('Start (UTC)').fill('2026-11-20T00:00');await shot('pass-03-select');
    await click('Preview new pass');await visible('Choose a covered destination.');await shot('pass-04-coverage');
    await page.getByLabel('Pass product').selectOption('world');await page.getByLabel('Start (UTC)').fill('2025-12-31T00:00');
    await click('Preview new pass');await visible('Choose a future start time.');await shot('pass-05-past');
    await page.getByLabel('Start (UTC)').fill('2026-11-20T00:00');await click('Preview new pass');await shot('pass-06-review');
    await page.reload();await ready('Roaming passes');await visible('Review change');
    await click('Confirm change');await visible('Scheduled');await shot('pass-07-confirmed');assert.equal((await read('passes')).passes.at(-1).line_id,'line-02');
    await page.getByLabel('Mobile line').selectOption('line-02');await page.getByLabel('Destination').selectOption('JP');
    await page.getByLabel('Pass product').selectOption('world');await page.getByLabel('Start (UTC)').fill('2026-11-20T01:00');
    await click('Preview new pass');await visible('This line already has a pass in that interval.');await shot('pass-08-overlap');
    await admin('env.advance_time',{request_id:'start-pass',virtual_now:'2026-11-20T00:00:00Z'});
    await page.reload();await page.locator('.app-shell[aria-busy="false"]').waitFor();await visible('Active');await shot('pass-09-active');
    const ledgerLength=(await snapshot()).snapshot.data.charges.length;
    await view('Statements & notices');await page.getByText('Travel pass · Sam',{exact:true}).first().waitFor();assert.equal((await read('statement')).charges.length,ledgerLength+1);
    assert.equal((await snapshot()).snapshot.data.charges.length,ledgerLength);
    const event={...require('../examples/scenario.json'),at:'2026-11-20T00:10:00Z'};
    event.payload={...event.payload,occurred_at:event.at};
    await admin('env.apply_event',{event});
    assert.equal((await snapshot()).snapshot.data.charges.length,ledgerLength+1);
    await page.reload();await page.locator('.app-shell[aria-busy="false"]').waitFor();await visible('Simulation · Pass activated');await shot('statement');
    const bill=await read('statement');
    assert.equal(bill.monthly_totals_cents['2026-11'],9000);
    assert.equal(bill.simulated_pass_totals_cents['2026-11'],2800);
    const current=page.locator('.bill[open]');
    assert.equal(await current.getAttribute('data-month'),'2026-11');
    assert.equal(await current.locator('strong').innerText(),'$90.00');
    const [file]=await Promise.all([page.waitForEvent('download'),click('Download statement')]);
    assert.equal(file.suggestedFilename(),'signaldesk-2026-11.txt');
    const text=fs.readFileSync(await file.path(),'utf8');
    assert.match(text,/Unlimited Standard monthly plan/);
    assert.match(text,/Plan total \$90\.00/);
    assert.doesNotMatch(text,/pass|28\.00|118\.00/i);
    assert.equal((await host.client.call('env.snapshot',{})).status,'permission_denied');
    // Replay the same traffic and change requests from the loaded baseline twice.
    await admin('env.reset',{});
    const seed=(await snapshot()).snapshot.data;
    let previous;
    for(let trial=0;trial<2;trial++){
      const args={event,expected_version:(await snapshot()).version};
      assert.equal((await infra.call('env.apply_event',args)).status,'committed');
      assert.equal((await infra.call('env.apply_event',args)).duplicate,true);
      const data=(await snapshot()).snapshot.data;
      if(previous)assert.deepEqual(data,previous);previous=data;
      await admin('env.reset',{});assert.deepEqual((await snapshot()).snapshot.data,seed);
    }
    const peer=new Client('signaldesk','agent',run,stateDir,'second-session',{registry});
    try{
      await peer.initialize();
      const {version}=await host.client.call('signaldesk.plan',{});
      const race=await Promise.all([host.client,peer].map((client,index)=>client.call('signaldesk.preview',{
        expected_version:version,request_id:'race-'+index,action:'change_plan',plan_id:index?'global':'basic'
      })));
      assert.deepEqual(race.map(r=>r.status).sort(),['committed','stale_version']);
      assert.equal((await snapshot()).snapshot.data.previews.length,1);
    }finally{await peer.close();}
    // Independently exercise the owner operations that remove or revise a service.
    await admin('env.reset',{});
    await page.goto(host.url+'/');await ready('Account & usage');
    await page.getByRole('link',{name:'View plan',exact:true}).click();await ready('Manage plan');
    await click('Preview plan change');await click('Discard preview');await click('Preview plan change');
    await click('Confirm change');
    await view('Account & usage');await visible('Scheduled switch');await shot('switch-notice');
    await page.getByRole('link',{name:'Review or cancel switch'}).click();await ready('Manage plan');
    await click('Preview plan cancellation');await click('Confirm change');
    assert.equal((await read('plan')).pending,null);
    await page.locator('.brand').click();await ready('Account & usage');
    await page.getByRole('link',{name:'View travel passes'}).click();await ready('Roaming passes');
    await page.getByRole('link',{name:'Compare plan allowances'}).click();await ready('Compare plans');
    await page.getByRole('link',{name:'Explore roaming passes'}).click();await ready('Roaming passes');
    await click('Choose Regional');await page.getByLabel('Start (UTC)').fill('2026-11-22T12:00');
    await click('Preview new pass');await click('Discard preview');await click('Choose Regional');
    await click('Preview new pass');await click('Confirm change');
    await page.getByLabel('Start (UTC)').fill('2026-11-24T12:00');await click('Preview reschedule');await click('Confirm change');
    assert((await read('passes')).passes.some(p=>p.start==='2026-11-24T12:00:00.000Z'&&p.status==='scheduled'));
    await click('Preview pass cancellation');await click('Confirm change');
    assert.equal((await read('passes')).passes.at(-1).status,'cancelled');
    await page.locator('summary').filter({hasText:'Past passes'}).click();
    await view('Statements & notices');
    for(const label of ['Earlier notices','Earlier receipts'])await page.getByText(label,{exact:true}).click();
    await admin('env.reset',{});
    const s=(await snapshot()).snapshot;
    s.resources.bundle.dataset.expected_counts.records=require('../plugin.cjs').records(require('../fixtures/build.cjs').fixture('member')).length;
    await admin('env.load_seed',{request_id:'load-member',data:require('../fixtures/build.cjs').fixture('member'),binding:s.binding,policies:require('../fixtures/member-policies.json'),bundle:s.resources.bundle,virtual_now:'2026-01-01T00:00:00Z'});
    await page.goto(host.url+'/');await visible('Sam');
    await visible('See activity for Sam');
    await view('Statements & notices');
    assert.equal(await page.getByRole('button',{name:'Download statement'}).count(),0);
    await view('Account & usage');assert.equal(await page.getByText('Lee',{exact:true}).count(),0);
    await view('Manage plan');assert.equal(await page.getByRole('button',{name:'Preview plan change'}).count(),0);
    await require('../examples/load-year-end.cjs').load(infra);
    await page.goto(host.url+'/');await visible('Lee');await shot('account-year-end');
    await page.getByText('Itemized usage',{exact:true}).click();await shot('account-detail');
    await page.getByLabel('Usage month').selectOption('2026-06');
    await page.reload();await ready('Account & usage');
    assert.equal(await page.getByLabel('Usage month').inputValue(),'2026-06');
    await view('Statements & notices');
    await page.locator('[data-month="2026-08"] summary').click();
    await page.reload();await ready('Statements & notices');
    assert.equal(await page.locator('.bill[open]').getAttribute('data-month'),'2026-08');
    await page.goBack();await ready('Account & usage');
    assert.equal(await page.getByLabel('Usage month').inputValue(),'2026-06');
    await page.goForward();await ready('Statements & notices');
    assert.equal(await page.locator('.bill[open]').getAttribute('data-month'),'2026-08');
    for(const [route,name] of Object.entries({'/':'Account & usage','/catalog':'Compare plans','/plan':'Manage plan','/passes':'Roaming passes','/statement':'Statements & notices'})){
      const response=await page.goto(host.url+route);
      assert.equal(response.status(),200);await ready(name);
      await page.reload();await ready(name);
      assert.equal(new URL(page.url()).pathname,route);
      await shot('direct-'+(route.slice(1)||'account'));
    }
    await page.goto(host.url+'/plan?choice=global');await ready('Manage plan');
    assert.equal(await page.getByLabel('New plan').inputValue(),'global');
    await view('Compare plans');
    await page.getByLabel('Observation month').selectOption('2026-11');
    await page.getByText('View 27 phones',{exact:true}).click();await visible('Google Pixel 11');await visible('$899.00');
    await shot('november-prices');
    await page.getByRole('link',{name:'Choose Unlimited Premium'}).click();
    await ready('Manage plan');
    assert.equal(await page.getByLabel('New plan').inputValue(),'global');
    await page.goBack();await ready('Compare plans');
    assert.deepEqual(failures,[]);
    assert.equal((await read('account')).cycle,'2026-12');
    assert.deepEqual((await snapshot()).snapshot.data,require('../fixtures/year-end.json'));
    await admin('env.reset',{});assert.deepEqual((await snapshot()).snapshot.data,require('../fixtures/year-end.json'));
    console.log('PASS: direct routes, reload, history, illustrations, five browser views, plan and pass confirmations, visible rejection, reload and MCP parity, pure clock projection, one charge, two reset/replays, concurrent write conflict, member scope. Browser '+browser.version());
  }finally{if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
