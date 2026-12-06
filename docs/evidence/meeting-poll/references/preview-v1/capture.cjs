'use strict';
// Public preview only: never publishes a poll or submits a real Doodle response.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../../..'),out=__dirname;
const mode=process.argv[2],source='https://doodle.com/meeting/organize/groups';
const viewports={desktop:{width:1440,height:1000},mobile:{width:390,height:844}};
const date=process.env.REFERENCE_DATE||'2026-12-05',title='Meeting poll reference test';
const save=(file,value)=>fs.writeFileSync(path.join(out,file),JSON.stringify(value,null,2)+'\n');
(async()=>{
 let browser,host,infra,prepared;const checks=[],captures=[];
 const check=(name,value)=>{assert.ok(value,name);checks.push(name);};
 const report={mode,captured_at:new Date().toISOString(),node:process.version,date,title,timezone:'America/Los_Angeles',checks,captures,passed:false};
 try{
  browser=await chromium.launch({headless:true});report.browser=browser.version();
  const context=await browser.newContext({viewport:viewports.desktop,timezoneId:report.timezone}),page=await context.newPage();page.setDefaultTimeout(15000);
  const shot=async(name,state)=>{await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(1200);const focused=mode==='reference'&&page.viewportSize().width===390;if(focused){await page.getByTestId('time-slot-item').first().evaluate(e=>scrollBy(0,e.getBoundingClientRect().top-200));await page.waitForTimeout(500);}await page.screenshot({path:path.join(out,name+'.png'),fullPage:!focused});captures.push({file:name+'.png',viewport:page.viewportSize(),full_page:!focused,scroll_y:await page.evaluate(()=>scrollY),state,at:new Date().toISOString()});};
  if(mode==='reference'){
   await page.goto(source,{waitUntil:'domcontentloaded',timeout:60000});await page.locator('input[name=title]').waitFor();await page.waitForTimeout(5000);
   const consent=page.getByRole('button',{name:'Accept All',exact:true});if(await consent.isVisible())await consent.click();
   await page.locator('input[name=title]').fill(title);await page.locator('input[name=organizerEmail]').fill('reference-test@example.com');
   // Select Friday and Saturday 10:00 using real pointer events. The assertion below
   // fails if the live calendar week no longer matches REFERENCE_DATE.
   for(const day of [5,6]){const slot=page.locator('.rbc-day-slot').nth(day).locator('.rbc-time-slot').nth(20);await slot.scrollIntoViewIfNeeded();await page.waitForTimeout(500);let box=await slot.boundingBox();await page.evaluate(y=>scrollBy(0,y-innerHeight/2),box.y);box=await slot.boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);await page.waitForTimeout(1200);if(day===6 && !(await page.locator('.ActionBar__limit-slots-selected').innerText()).startsWith('2 of')){await page.mouse.click(box.x+box.width/2,box.y+box.height/2);await page.waitForTimeout(1200);}}
   check('Two real calendar choices selected',await page.getByText('2 of 20 times selected',{exact:true}).isVisible());
   await page.getByRole('button',{name:'Preview',exact:true}).click();await page.getByTestId('time-slot-item').first().waitFor();await page.waitForTimeout(5000);
   report.entry_url=source;report.preview_url=page.url();report.account='anonymous organizer viewing participant-facing preview';
   check('Preview explicitly forbids response submission',(await page.locator('body').innerText()).includes('You won’t be able to submit a response.'));
   const expected=new Intl.DateTimeFormat('en-US',{dateStyle:'full',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
   check('Reference date matches recorded fixture',(await page.locator('body').innerText()).includes(expected));
   check('Two candidate slots rendered',await page.getByTestId('time-slot-item').count()===2);check('Both choices are 10 AM for one hour',(await page.getByTestId('time-slot-item').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')))).every(t=>t==='10:00 AM 1 h'));const previous=new Intl.DateTimeFormat('en-US',{dateStyle:'full',timeZone:'UTC'}).format(new Date(Date.parse(date+'T12:00:00Z')-86400000));check('First choice date matches recorded fixture',(await page.locator('body').innerText()).includes(previous));
   const item=page.getByTestId('time-slot-item').first(),box=item.locator('input[type=checkbox]');
   for(const [device,viewport] of Object.entries(viewports)){
    await page.setViewportSize(viewport);
    // The previous loop restores the first slot to No; second slot stays No.
    check(device+' initial No',!(await box.isChecked()));await shot('reference-'+device+'-no','participant-facing preview; default No; not submitted');
    await item.click();check(device+' click selects Yes',await box.isChecked());await shot('reference-'+device+'-yes','participant-facing preview; first slot Yes; not submitted');
    await item.click();check(device+' second click selects If need be',await box.evaluate(e=>e.indeterminate));await shot('reference-'+device+'-if-needed','participant-facing preview; first slot If need be; not submitted');
    await item.click();check(device+' third click restores No',!(await box.isChecked())&&!await box.evaluate(e=>e.indeterminate));
   }
   // Keep the original full page outside Git; only sanitized screenshots are committed.
   const cdp=await context.newCDPSession(page);const snapshot=await cdp.send('Page.captureSnapshot',{format:'mhtml'});fs.writeFileSync('/tmp/meeting-poll-reference-preview.mhtml',snapshot.data);report.local_mhtml='/tmp/meeting-poll-reference-preview.mhtml';
   report.body_text=await page.locator('body').innerText();
  }else if(mode==='candidate'){
   const {start}=require(root+'/runtime/web/server.cjs'),{prepare}=require(root+'/runtime/prepare.cjs'),{Client}=require(root+'/runtime/client.cjs'),{digestTree}=require(root+'/runtime/verify.cjs');
   report.app_sha256=digestTree(root+'/apps/meeting-poll');report.source_commit=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();report.runtime=require(root+'/runtime/package.json').version;
   prepared=prepare(root+'/apps/meeting-poll');host=await start({app:'meeting-poll',registry:prepared.registry,stateDir:path.join(prepared.root,'state'),run:'preview-comparison',profile:'sandbox'});
   infra=new Client('meeting-poll','infra','preview-comparison',host.stateDir,'preview-evidence',{registry:prepared.registry});await infra.initialize();
   const seed=require(root+'/apps/meeting-poll/fixtures/minimal.json'),binding=require(root+'/apps/meeting-poll/fixtures/binding.json');
   const poll=seed.polls.find(p=>p.id==='poll-review');seed.polls=[poll];seed.notifications=[];poll.title=title;poll.description='';poll.location='';poll.responses=[];poll.history=poll.history.filter(h=>h.action==='create'||h.action==='publish');
   // December fixture: Friday/Saturday 10:00 PST, matching the live capture.
   assert.match(date,/^2026-12-/);poll.slots.forEach((s,i)=>{const day=new Date(Date.parse(date+'T00:00:00Z')-(1-i)*86400000).toISOString().slice(0,10);s.start=day+'T18:00:00.000Z';s.end=day+'T19:00:00.000Z';s.timezone=report.timezone;});poll.deadline=poll.slots[0].start.replace('T18:','T17:');
   const snapshot=()=>infra.call('env.snapshot');const loaded=await infra.call('env.load_seed',{expected_version:(await snapshot()).version,data:seed,binding,virtual_now:'2026-12-03T12:00:00Z'});check('Isolated participant fixture loaded',loaded.status==='ready');
   report.account='poll-maya / person-maya';report.role='participant';report.fixture=seed;
   await page.goto(host.accessUrl);await page.locator('#app[aria-busy=false]').waitFor();await page.locator('[data-record-id=poll-review]').click();await page.locator('.detail[data-selected-id=poll-review]').waitFor();
   check('Participant has no organizer actions',await page.getByRole('button',{name:'Confirm meeting',exact:true}).count()===0);
   await page.getByRole('button',{name:'Your availability',exact:true}).click();const vote=page.locator('[data-field=vote-slot-1]'),second=page.locator('[data-field=vote-slot-2]');
   for(const [device,viewport] of Object.entries(viewports)){
    await page.setViewportSize(viewport);await vote.selectOption('');await second.selectOption('');await shot('candidate-'+device+'-unanswered','participant response form; unanswered; not submitted');
    await vote.selectOption('no');await second.selectOption('no');await shot('candidate-'+device+'-no','participant response form; explicit No; not submitted');
    await vote.selectOption('yes');await shot('candidate-'+device+'-yes','participant response form; first slot Yes; not submitted');
    await vote.selectOption('if-needed');await shot('candidate-'+device+'-if-needed','participant response form; first slot If needed; not submitted');
   }
   const before=await snapshot();check('Unsaved choices do not mutate state',before.snapshot.data.polls[0].responses.length===0);
   await page.getByRole('button',{name:'Submit response',exact:true}).click();await page.locator('dialog').waitFor({state:'hidden'});await page.reload();await page.locator('.detail[data-selected-id=poll-review]').waitFor();
   const read=await host.client.call('meeting-poll.get',{id:'poll-review'});check('Reload and Agent readback retain If needed / No',read.item.responses.at(-1).votes.map(v=>v.value).join(',')==='if-needed,no');report.saved_readback=read;
   for(const [device,viewport] of Object.entries(viewports)){await page.setViewportSize(viewport);await shot('candidate-'+device+'-saved','participant response persisted after reload; original equivalent remains N/A');}
   await page.getByRole('button',{name:'Withdraw response',exact:true}).click();await page.locator('dialog button[type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});await page.reload();await page.locator('.detail[data-selected-id=poll-review]').waitFor();
   const withdrawn=await host.client.call('meeting-poll.get',{id:'poll-review'});check('Withdrawal persists after reload and Agent readback',withdrawn.item.responses.at(-1).withdrawn===true);report.withdrawn_readback=withdrawn;await page.setViewportSize(viewports.desktop);await shot('candidate-desktop-withdrawn','participant withdrawal persisted after reload; original equivalent remains N/A');
  }else throw Error('Use reference or candidate');
  report.passed=true;
 }catch(e){report.error=e.stack;process.exitCode=1;}finally{if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();if(prepared)prepared.cleanup();save(mode+'.json',report);console.log(JSON.stringify({mode,passed:report.passed,checks:checks.length,error:report.error}));}
})();
