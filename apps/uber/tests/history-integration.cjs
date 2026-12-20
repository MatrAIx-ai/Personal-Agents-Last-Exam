'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {execFile, spawn} = require('node:child_process'), {promisify} = require('node:util');
const exec = promisify(execFile), {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
const {historyPackage} = require('../src/history-package.cjs');
const {config} = require('../src/history.cjs');
const {instant} = require('../src/domain.cjs');
const app = path.resolve(__dirname,'..'), registry=path.join(app,'registry.json');
const out=path.resolve(app,'../../.artifacts/uber/history');
async function main() {
  fs.mkdirSync(out,{recursive:true});
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'uber-history-test-')), clients=[];
  let browser, child, launcherErrors='';
  const report={schema:'uber.history-evidence.v1',captured_at:new Date().toISOString(),app_version:require('../app.json').version,checks:[],captures:[],passed:false};
  const check=(name,condition)=>{assert.ok(condition,name);report.checks.push(name);};
  async function client(role,run='history-test') {
    const c=new Client('uber',role,run,stateDir,'history-test',{registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});clients.push(c);await c.initialize();return c;
  }
  const cli=async(...args)=>JSON.parse((await exec(process.execPath,[path.join(app,'scripts/history.cjs'),...args,'--state-dir',stateDir],{maxBuffer:4*1024*1024})).stdout);
  try {
    const imported=await cli('import','--run','history-test');
    check('Documented CLI imports a complete provenance bundle',imported.result.status==='ready'&&imported.result.quality.automated_pass&&imported.trips===336&&imported.receipts===312);
    const infra=await client('infra'),agent=await client('agent');
    const initial=await infra.call('env.snapshot'), payload=historyPackage();
    assert.deepEqual(initial.snapshot.data,payload.data);
    check('Import establishes the selected clock and reset baseline',initial.snapshot.virtual_now===config.default_as_of);
    const result=await agent.call('uber.rides.list',{month:'2025-10',status:'completed',order:'newest'});
    check('MCP returns October completed trips with a charged total',result.status==='ok'&&result.total>0&&result.items.every(t=>t.status==='completed'));
    const selected=result.items[0], receipt=(await agent.call('uber.receipts.get',{id:selected.receipt_id})).receipt;
    check('MCP retrieves the receipt linked to a historical trip',receipt.trip_id===selected.id&&receipt.simulated&&receipt.provenance.kind==='synthetic');
    const firstPage=await agent.call('uber.rides.list',{limit:20,order:'newest'}), nextPage=await agent.call('uber.rides.list',{limit:20,offset:20,order:'newest'});
    check('MCP pagination is complete and non-overlapping',firstPage.total===336&&firstPage.has_more&&nextPage.items.every(t=>!firstPage.items.some(a=>a.id===t.id)));
    const denied=await agent.call('env.reset',{expected_version:initial.version});
    check('Agent cannot reset imported history',denied.status==='permission_denied');
    const bad=structuredClone(payload);bad.data.receipts[0].amount_cents++;
    const rejected=await infra.call('env.load_seed',{...bad,expected_version:initial.version,request_id:'bad-history'});
    check('Invalid import rejected atomically',rejected.status!=='ready');assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,initial.snapshot.data);
    await agent.close();const restarted=await client('agent');
    check('Historical records survive MCP process restart',(await restarted.call('uber.rides.list')).total===336);
    const cutoff='2026-01-01T06:00:00.000Z';
    const partial=await cli('import','--run','history-cutoff','--as-of',cutoff);
    const cutoffClient=await client('agent','history-cutoff'), cutoffView=await cutoffClient.call('uber.view.get');
    check('CLI cutoff excludes all future and unfinished chains',partial.trips>0&&partial.trips<336&&cutoffView.trips.every(t=>Date.parse(t.updated_at)<Date.parse(cutoff))&&cutoffView.receipts.every(r=>Date.parse(r.created_at)<Date.parse(cutoff)));
    // Use the actual launcher on the existing imported run. A second invocation below tests builtin loading.
    async function launch(run,extra=[]) {
      child=spawn(process.execPath,[path.join(app,'scripts/serve.cjs'),'--run',run,'--state-dir',stateDir,'--scenario','manual',...extra],{stdio:['ignore','pipe','pipe']});
      launcherErrors='';child.stderr.on('data',b=>{launcherErrors+=b;});
      return new Promise((resolve,reject)=>{
        let output='';const timer=setTimeout(()=>reject(Error('Launcher timeout: '+launcherErrors)),20000);
        child.stdout.on('data',b=>{output+=b;const match=output.match(/Open (http:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
        child.once('exit',code=>{clearTimeout(timer);reject(Error('Launcher exited '+code+': '+launcherErrors));});
      });
    }
    async function stopLauncher() {
      if(child&&child.exitCode===null){const done=new Promise(resolve=>child.once('exit',resolve));child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),5000);await done;clearTimeout(timer);}child=null;
    }
    const url=await launch('history-test');browser=await chromium.launch({headless:true});
    const context=await browser.newContext({viewport:{width:1365,height:920}}), external=[],errors=[];
    await context.route('**/*',route=>{const host=new URL(route.request().url()).hostname;if(['127.0.0.1','localhost','[::1]'].includes(host))return route.continue();external.push(host);return route.abort();});
    const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);await page.getByRole('heading',{name:'Get a ride'}).waitFor();
    await page.getByRole('button',{name:'Activity',exact:true}).click();
    await page.locator('[data-testid=history-summary]').filter({hasText:'336 trips'}).waitFor();
    async function shot(label){const file=label+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});report.captures.push({file,label,viewport:page.viewportSize()});}
    await shot('01-history');
    const firstIds=await page.locator('.activity-item').evaluateAll(nodes=>nodes.map(n=>n.dataset.tripId));
    await page.getByRole('button',{name:'Next',exact:true}).click();
    const nextIds=await page.locator('.activity-item').evaluateAll(nodes=>nodes.map(n=>n.dataset.tripId));
    check('GUI paginates without duplicate entries',firstIds.length===20&&nextIds.length===20&&nextIds.every(id=>!firstIds.includes(id)));
    await page.locator('#history-month').fill('2025-10');await page.locator('#history-status').selectOption('completed');
    await page.getByRole('button',{name:'Search history',exact:true}).click();
    assert.deepEqual(await page.locator('.activity-item').evaluateAll(nodes=>nodes.map(n=>n.dataset.tripId)),result.items.map(t=>t.id));
    const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
    check('GUI filters and totals match MCP', (await page.locator('[data-testid=history-summary]').innerText()).includes(money(result.charged_cents)));
    await page.reload();await page.locator('#history-month').waitFor();assert.equal(await page.locator('#history-month').inputValue(),'2025-10');
    check('History filters survive reload',await page.locator('.activity-item').count()===result.total);await shot('02-october-completed');
    await page.locator('[data-trip-id="'+selected.id+'"]').click();await page.getByRole('region',{name:'Receipt',exact:true}).waitFor();
    check('GUI receipt matches MCP amount and identifier',(await page.getByRole('region',{name:'Receipt',exact:true}).innerText()).includes(receipt.id)&&(await page.locator('[data-testid=fare-total]').innerText())===money(receipt.amount_cents));
    await shot('03-historical-receipt');await page.setViewportSize({width:390,height:844});await shot('04-mobile-receipt');
    check('Mobile receipt has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByRole('button',{name:'Activity',exact:true}).click();await page.getByRole('button',{name:'Clear filters',exact:true}).click();
    await page.locator('#history-search').fill('missing-place-history-987');await page.getByRole('button',{name:'Search history',exact:true}).click();
    check('Unknown history search has an explicit empty result',await page.getByText('No trips match these filters.',{exact:true}).count()===1);await shot('05-empty-search');
    await page.getByRole('button',{name:'Ride',exact:true}).click();
    await page.getByRole('button',{name:'Book another ride',exact:true}).click();
    await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:'Confirm ride',exact:true}).click();
    await page.locator('[data-status=requested]').waitFor();
    let snap=await infra.call('env.snapshot');const live=snap.snapshot.data.trips.at(-1),q=snap.snapshot.data.quotes.find(q=>q.id===live.quote_id);
    for(const [status,seconds] of [['matched',30],['arriving',60],['arrived',210],['in_progress',240],['completed',240+q.duration_s]]){
      snap=await infra.call('env.snapshot');const r=await infra.call('env.apply_event',{expected_version:snap.version,event:{event_id:'history-live-'+status,at:instant(live.created_at,seconds),operation:'uber.ride.transition',payload:{trip_id:live.id,status,...(status==='matched'?{driver_id:snap.snapshot.data.config.driver_id}:{})}}});assert.equal(r.status,'committed',JSON.stringify(r));
    }
    await page.locator('[data-status=completed]').waitFor();await shot('06-new-trip');
    check('GUI can add and complete a new trip after import',(await restarted.call('uber.rides.list')).total===337);
    const reset=await cli('reset','--run','history-test');check('Documented reset restores historical counts',reset.trips===336&&reset.receipts===312);
    const restored=await infra.call('env.snapshot');assert.deepEqual(restored.snapshot.data,initial.snapshot.data);assert.deepEqual(restored.snapshot.resources.bundle,initial.snapshot.resources.bundle);
    check('Reset restores data, provenance bundle, and virtual time',restored.snapshot.virtual_now===config.default_as_of&&restored.version.epoch>initial.version.epoch);
    await page.getByRole('button',{name:'Activity',exact:true}).click();await page.getByRole('button',{name:'Clear filters',exact:true}).click();
    await page.locator('[data-testid=history-summary]').filter({hasText:'336 trips'}).waitFor();await shot('07-reset-history');
    const admin=await page.evaluate(async()=>{const bootstrap=await(await fetch('/api/bootstrap')).json();return(await fetch('/api/call',{method:'POST',headers:{'content-type':'application/json','x-csrf-token':bootstrap.csrf_token},body:JSON.stringify({name:'env.reset',arguments:{}})})).status;});
    check('Browser cannot directly reset history',admin===403);
    check('Browser has no script errors or external requests',!errors.length&&!external.length);
    check('Launcher produced no errors',launcherErrors==='');await context.close();await stopLauncher();
    await launch('history-builtin',['--history','builtin','--as-of',cutoff]);
    const builtin=await client('agent','history-builtin');check('Launcher builtin option imports the selected history',(await builtin.call('uber.rides.list')).total===partial.trips);
    await stopLauncher();
    report.browser=browser.version();report.totals={trips:336,quotes:336,receipts:312};report.cutoff={as_of:cutoff,trips:partial.trips};
    report.mcp_query={arguments:{month:'2025-10',status:'completed',order:'newest'},result,receipt};report.external_requests=external;report.browser_errors=errors;report.passed=true;
    fs.writeFileSync(path.join(out,'restored-state.json'),JSON.stringify({data:restored.snapshot.data,virtual_now:restored.snapshot.virtual_now,version:restored.version},null,2)+'\n');
  } finally {
    await browser?.close();for(const c of clients)await c.close();
    if(child&&child.exitCode===null){const done=new Promise(resolve=>child.once('exit',resolve));child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),5000);await done;clearTimeout(timer);}
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');fs.rmSync(stateDir,{recursive:true,force:true});
  }
  console.log(JSON.stringify({passed:report.passed,checks:report.checks.length,captures:report.captures.length,report:path.join(out,'report.json')}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
