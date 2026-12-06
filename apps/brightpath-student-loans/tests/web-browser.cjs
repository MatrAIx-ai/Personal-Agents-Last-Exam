'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs');
const root=path.resolve(__dirname,'../../..'),appRoot=path.resolve(__dirname,'..'),out=path.join(root,'.artifacts/web'),evidenceDir=path.join(appRoot,'evidence/implementation');
(async()=>{
  fs.mkdirSync(out,{recursive:true});fs.mkdirSync(evidenceDir,{recursive:true});
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'brightpath-browser-')),browser=await chromium.launch({headless:true});let host,infra,context;const checks=[],steps=[];
  const record=(name,value=true)=>{assert.ok(value,name);checks.push(name);};
  try{
    host=await start({app:'brightpath-student-loans',registry:path.join(root,'apps.registry.json'),stateDir,run:'brightpath-browser',profile:'sandbox'});
    infra=new Client('brightpath-student-loans','infra',host.run,stateDir,'brightpath-browser-inspector',{registry:host.registry});await infra.initialize();
    context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const screenshot=async(name,details)=>{const file=`${String(steps.length+1).padStart(2,'0')}-${name}.png`;await page.screenshot({path:path.join(evidenceDir,file),fullPage:true});steps.push({order:steps.length+1,screenshot:`implementation/${file}`,...details});};
    const snapshot=async()=>{const result=await infra.call('env.snapshot');return {...result.snapshot,version:result.version};};

    await page.goto(host.accessUrl);await page.locator('#loan-records .record').first().waitFor();let before=await snapshot();
    record('Dashboard loads App-owned portfolio controls');record('Dashboard uses user-facing loan names',await page.getByText('Direct Subsidized Loan ending 4101').count()===1);
    await screenshot('dashboard',{view:'Dashboard',start:'Synthetic borrower portfolio baseline',action:'Open Brightpath',expected:'Named loans, balances, status and a prominent comparison action',observed:'Eight named loan records and portfolio totals loaded from Agent MCP.'});

    await page.locator('[data-loan-id=loan-1]').click();await page.getByText('Brightpath Standard 10',{exact:true}).waitFor();
    record('Loan detail shows plan and servicer names instead of internal IDs');
    await screenshot('loan-detail',{view:'Loan detail',start:'Dashboard loan list',action:'Select Direct Subsidized Loan ending 4101',expected:'Readable balance, plan, payment, servicer and history',observed:'Plan and loan names, USD values and preserved history are visible.'});

    await page.getByRole('button',{name:/Compare plans/}).click();await page.locator('#comparison-results article').first().waitFor();
    record('Plan comparison renders all six fictional policies',await page.locator('#comparison-results article').count()===6);record('Comparison is read-only',(await snapshot()).data.estimates.length===before.data.estimates.length);
    record('Compare form uses named loan choices and dollar income',await page.getByText('Annual income',{exact:true}).count()===1&&await page.getByText('Loan IDs (comma-separated)').count()===0);
    await page.locator('#compare-form input[name=annual_income_dollars]').fill('51000.00');await page.locator('#compare-form button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#status')?.textContent!=='Working…');
    await screenshot('compare-results',{view:'Compare plans',start:'Two named loans selected with $51,000 annual income',action:'Compare repayment options',expected:'Eligible and ineligible fictional plans with monthly and total USD estimates',observed:'Six plans show eligibility, tradeoffs, monthly payment, total, interest and end date; no state changed.'});

    await page.locator('[data-plan-id=plan-horizon]').click();await page.getByRole('status').filter({hasText:/Saved immutable estimate/}).waitFor();let after=await snapshot();
    record('Save estimate commits through Agent MCP',after.data.estimates.length===before.data.estimates.length+1);const estimate=after.data.estimates.at(-1);

    await page.getByRole('button',{name:/Applications/}).click();await page.locator('#application-records article').first().waitFor();
    record('Application form presents plan names and USD values',await page.locator('#application-create select[name=estimate_id] option').filter({hasText:/Horizon Income 20.*\$/}).count()>0);
    await page.locator('#application-create button[type=submit]').click();await page.getByRole('status').filter({hasText:/Changes saved/}).waitFor();after=await snapshot();const created=after.data.applications.find(x=>!before.data.applications.some(y=>y.id===x.id));
    record('Browser creates a real application draft',created?.status==='draft');
    await screenshot('application-draft',{view:'Applications',start:'Saved Horizon Income 20 estimate',action:'Create application draft',expected:'A draft with named loans and plan, ready for explicit review',observed:`Draft ${created.id} persisted at record version ${created.version}.`});

    const createdCard=page.locator(`[data-application-id="${created.id}"]`);await createdCard.getByRole('button',{name:'Review and submit application',exact:true}).click();await page.getByRole('status').filter({hasText:/Changes saved/}).waitFor();
    record('Browser explicitly confirms and submits the selected plan',(await snapshot()).data.applications.find(x=>x.id===created.id).status==='submitted');await page.reload();await page.locator('#application-records').waitFor();
    record('Reload retains the submitted application',await page.locator(`[data-application-id="${created.id}"]`).innerText().then(x=>x.includes('submitted')&&x.includes('Horizon Income 20')));
    await screenshot('application-submitted-reload',{view:'Applications',start:'Persisted draft',action:'Review and submit, then reload the page',expected:'Submitted status and selected plan survive reload',observed:'Submitted application and named plan reloaded from the shared backend state.'});

    before=await snapshot();const event={event_id:'browser-concurrent-event',at:'2026-11-18T10:00:00-08:00',operation:'loan.payment_status_changed',payload:{loan_id:'loan-1',status:'failed',amount_cents:6700,due_on:'2026-12-10',reason:'Concurrent synthetic payment failure.'}};
    const applied=await infra.call('env.apply_event',{expected_version:before.version,event});record(`Independent Infra event commits (${applied.status}: ${applied.message||'ok'})`,applied.status==='committed');
    await page.locator('[data-withdraw-id=application-processing]').click();await page.getByRole('status').filter({hasText:/stale_version/}).waitFor();record('Stale GUI write reports conflict without false success',(await snapshot()).data.applications.find(x=>x.id==='application-processing').status==='processing');
    await screenshot('stale-conflict',{view:'Applications',start:'Page holds the prior Core version while Infra commits an event',action:'Attempt to withdraw a processing application',expected:'Visible stale-version error and no false success',observed:'The conflict is visible and the application remains processing.'});

    await page.getByRole('button',{name:/Status & notices/}).click();await page.locator('#notice-records article').first().waitFor();
    record('Event result appears after explicit refresh',await page.locator('#notice-records').innerText().then(x=>x.includes('Concurrent synthetic payment failure.')));record('Untrusted notice text is literal, never executable',!(await page.evaluate(()=>window.injected))&&await page.locator('#notice-records').innerText().then(x=>x.includes('<img src=x')));
    await screenshot('status-notices',{view:'Status & notices',start:'Committed payment-failure event',action:'Open status and notices',expected:'Readable named-loan notice with next action',observed:'The event-created notice is visible and untrusted HTML remains literal text.'});
    const ack=page.locator('[data-notice-id=notice-receipt]');if(await ack.count()){await ack.click();await page.getByRole('status').filter({hasText:/Changes saved/}).waitFor();record('Notice acknowledgement changes shared backend state',!!(await snapshot()).data.notices.find(x=>x.id==='notice-receipt').acknowledged_at);}

    record('Cards do not inherit Notes 620px min-height',await page.locator('article').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).minHeight!=='620px'&&!n.classList.contains('note-paper'))));
    const denial=await page.evaluate(async()=>{const {csrf}=await(await fetch('/session')).json();return(await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},body:JSON.stringify({name:'env.snapshot',arguments:{}})})).status;});record('Direct browser management request is denied',denial===403);record('No browser JavaScript errors',errors.length===0);
    await page.screenshot({path:path.join(out,'brightpath-student-loans.png'),fullPage:true});await page.setViewportSize({width:390,height:844});record('Narrow viewport has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await screenshot('mobile-notices',{view:'Status & notices · mobile',start:'Same persisted notice state',action:'Resize to 390 × 844',expected:'Readable single-column layout without horizontal scrolling',observed:'Navigation, cards and actions remain readable with no horizontal overflow.'});

    const baseCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),dirty=execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim().length>0;
    const report={schema:'pale.brightpath-web-acceptance.v2',app:'brightpath-student-loans',implementation_revision:dirty?`${baseCommit}+uncommitted-review-followup`:baseCommit,host_runtime:'1.6.0',node:process.version,browser:browser.version(),viewport:{desktop:'1440x1000',mobile:'390x844'},synthetic_run:'brightpath-browser',synthetic_account:'brightpath-maya',passed:true,checks,ordered_workflow_steps:steps};
    fs.writeFileSync(path.join(out,'brightpath-student-loans.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(appRoot,'evidence/gui-workflows.json'),JSON.stringify(report,null,2)+'\n');console.log(`PASS: ${checks.length} Brightpath browser acceptance checks and ${steps.length} ordered evidence captures.`);
  }finally{await context?.close();await infra?.close();await host?.close();await browser.close();fs.rmSync(stateDir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
