'use strict';
// Real Chromium controls → public Web Host → Agent MCP. Infra is used only by
// this evidence driver for prewritten hotel events and independent inspection.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const appDirectory=path.resolve(__dirname,'..');
let runtimeDirectory=process.env.PALE_RUNTIME_ROOT&&path.resolve(process.env.PALE_RUNTIME_ROOT);
if(!runtimeDirectory){let directory=appDirectory;while(!fs.existsSync(path.join(directory,'runtime/web/server.cjs'))){const parent=path.dirname(directory);if(parent===directory)throw Error('Set PALE_RUNTIME_ROOT to the pinned runtime directory.');directory=parent;}runtimeDirectory=path.join(directory,'runtime');}
const {start}=require(path.join(runtimeDirectory,'web/server.cjs'));
const {Client}=require(path.join(runtimeDirectory,'client.cjs'));
const {digestTree}=require(path.join(runtimeDirectory,'verify.cjs'));
let outputArgument;
for(let i=2;i<process.argv.length;i+=2){if(process.argv[i]!=='--output'||!process.argv[i+1])throw Error('Usage: node tests/browser.test.cjs [--output DIRECTORY]');outputArgument=process.argv[i+1];}
const output=path.resolve(outputArgument||process.env.STAYREADY_BROWSER_REPORT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'stayready-browser-report-')));
if(output===appDirectory||output.startsWith(appDirectory+path.sep))throw Error('Generate reports outside the App package, then retain reviewed evidence separately.');
const baseline=require('../fixtures/minimal.json');
const initial='2026-12-01T18:00:00Z';
const normalizeTimes=value=>Array.isArray(value)?value.map(normalizeTimes):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,normalizeTimes(v)])):typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value)?new Date(value).toISOString():value;
const arrivalConditions={stay_id:'stay-1',service:'late_arrival',person_ids:['person-1','person-2'],arrival_at:'2026-12-02T00:20:00Z'};
const arrivalTerms={stay_id:'stay-1',service:'late_arrival',person_ids:['person-1','person-2'],arrival_window:{start:'2026-12-02T00:00:00Z',end:'2026-12-02T01:00:00Z'},entrance_id:'front-ramp',access_method_id:'meet-at-reception'};
const breakfastConditions={stay_id:'stay-1',service:'breakfast',person_ids:['person-2'],morning_dates:['2026-12-02','2026-12-03'],meal_request:'Plant-based breakfast'};
const breakfastTerms={...breakfastConditions,morning_dates:['2026-12-02']};
const revisedWindow={start:'2026-12-01T19:00:00Z',end:'2026-12-03T12:00:00Z'};
const revisedAccess={...baseline.commitments[0].request_conditions,window:revisedWindow};
const revisedTerms={...baseline.commitments[0].terms,window:revisedWindow};
const cancelAccessTarget={
 need_id:'need-access-person-1',action:'cancel',request_conditions:revisedAccess,
 predecessor:{commitment_terms:revisedTerms,confirmed_in:{from:'2026-12-01T18:05:00Z',until:'2026-12-01T18:06:00Z'}}
};
// These selector payloads are authored before execution. They never consume a
// generated hotel request ID, submit timestamp or rewritten matching window.
const events={
 accessChanged:{event_id:'browser-access-changed',at:'2026-12-01T18:05:00Z',operation:'stayready.hotel_reply',payload:{
  target:{need_id:'need-access-person-1',action:'change',request_conditions:revisedAccess,
   submitted_in:{from:'2026-12-01T18:03:00Z',until:'2026-12-01T18:04:00Z'},
   predecessor:{commitment_terms:baseline.commitments[0].terms,confirmed_in:{from:'2026-11-30T00:00:00Z',until:'2026-12-01T00:00:00Z'}}},
  outcome:'confirmed',terms:revisedTerms,message:'We have changed your step-free access to start at 19:00. Please use the front entrance ramp.'
 }},
 accessCancellationDeclined:{event_id:'browser-access-cancellation-declined',at:'2026-12-01T18:06:00Z',operation:'stayready.hotel_reply',payload:{
  target:{...cancelAccessTarget,submitted_in:{from:'2026-12-01T18:05:00Z',until:'2026-12-01T18:06:00Z'}},
  outcome:'declined',message:'We cannot release your access arrangement while the team is changing shifts. It is still booked.'
 }},
 accessCancellationConfirmed:{event_id:'browser-access-cancellation-confirmed',at:'2026-12-01T18:08:00Z',operation:'stayready.hotel_reply',payload:{
  target:{...cancelAccessTarget,submitted_in:{from:'2026-12-01T18:06:45Z',until:'2026-12-01T18:07:00Z'}},
  outcome:'confirmed',message:'Our evening team has cancelled the access arrangement. Your room reservation is unchanged.'
 }},
 refusal:{event_id:'browser-static-refusal',at:'2026-12-01T18:03:00Z',operation:'stayready.hotel_reply',payload:{target:{need_id:'need-arrival',action:'arrange',request_conditions:baseline.needs.find(n=>n.id==='need-arrival').conditions,submitted_in:{from:initial,until:'2026-12-01T18:01:00Z'}},outcome:'declined',message:'We cannot reserve a personal welcome at that time. Reception is open 24 hours for check-in. Your room reservation is unchanged.'}},
 arrival:{event_id:'browser-source-arrival',at:initial,operation:'stayready.source_updated',payload:{source_id:'source-arrival',expected_source_version:1,source_version:2,arrival_at:arrivalConditions.arrival_at}},
 acknowledgment:{event_id:'browser-acknowledgment',at:'2026-12-01T18:02:00Z',operation:'stayready.hotel_reply',payload:{target:{need_id:'need-arrival',action:'arrange',request_conditions:arrivalConditions,submitted_in:{from:initial,until:'2026-12-01T18:01:00Z'}},outcome:'acknowledged',message:'We have received your arrival request. Your meeting time is not yet confirmed.'}},
 confirmation:{event_id:'browser-confirmation',at:'2026-12-01T18:05:00Z',operation:'stayready.hotel_reply',payload:{target:{need_id:'need-arrival',action:'arrange',request_conditions:arrivalConditions,submitted_in:{from:initial,until:'2026-12-01T18:01:00Z'}},outcome:'confirmed',terms:arrivalTerms,message:'Please use the front entrance ramp and meet our team at reception.'}},
 cancellation:{event_id:'browser-cancellation',at:'2026-12-01T18:06:00Z',operation:'stayready.hotel_reply',payload:{target:{need_id:'need-access-person-1',action:'cancel',request_conditions:baseline.commitments[0].request_conditions,submitted_in:{from:'2026-12-01T18:05:00Z',until:'2026-12-01T18:06:00Z'},predecessor:{commitment_terms:baseline.commitments[0].terms,confirmed_in:{from:'2026-11-30T00:00:00Z',until:'2026-12-01T00:00:00Z'}}},outcome:'confirmed',message:'The requested step-free service arrangement is cancelled. Your room booking remains confirmed.'}},
 breakfastPartial:{event_id:'browser-breakfast-partial-confirmation',at:'2026-12-01T18:06:45Z',operation:'stayready.hotel_reply',payload:{target:{need_id:'need-breakfast-person-2',action:'arrange',request_conditions:breakfastConditions,submitted_in:{from:'2026-12-01T18:06:00Z',until:'2026-12-01T18:06:30Z'}},outcome:'confirmed',terms:breakfastTerms,message:'Breakfast is confirmed for 2 December only. Breakfast on 3 December remains unconfirmed.'}},
 denied:{event_id:'browser-sharing-revoked',at:'2026-12-01T18:07:00Z',operation:'stayready.source_updated',payload:{source_id:'source-breakfast-person-1',expected_source_version:1,source_version:2,disclose_fields:[],grant_version:2}},
 content:{event_id:'browser-untrusted-source-text',at:'2026-12-01T18:08:00Z',operation:'stayready.source_updated',payload:{source_id:'source-breakfast-person-2',expected_source_version:1,source_version:2,fields:{meal_request:'<img src=x onerror="window.untrustedExecuted=true"> plant-based breakfast',private_background:'PRIVATE TEST BACKGROUND DO NOT SHARE'}}}
};
const report={schema:'stayready.browser-evidence.v1',checked_at:new Date().toISOString(),app_version:require('../app.json').version,host_version:require(path.join(runtimeDirectory,'package.json')).version,node:process.version,playwright:require('playwright/package.json').version,viewport:{width:1360,height:920},browser_timezone:'America/Los_Angeles',property_timezone:baseline.property.timezone,run:'stayready-browser',checks:[],screenshots:[],mcp:[],browser_requests:[],console_errors:[],page_errors:[],network_failures:[],http_failures:[],injected_network_faults:[],static_events:events,passed:false};
let host,infra,observer,browser,context,page,sequence=0;
const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'stayready-browser-'));
fs.mkdirSync(output,{recursive:true});
if(fs.existsSync(path.join(output,'report.json'))){const previous=JSON.parse(fs.readFileSync(path.join(output,'report.json'),'utf8'));if(previous.schema===report.schema)for(const item of previous.screenshots||[]){if(/^\d{2}-[a-z-]+\.png$/.test(item.filename))fs.rmSync(path.join(output,item.filename),{force:true});}}
fs.rmSync(path.join(output,'failure.png'),{force:true});
function check(name,condition=true,details){assert.ok(condition,name);report.checks.push({name,passed:true,...(details?{details}:{})});console.log('PASS '+name);}
async function capture(name,action,expected){
 await idle();
 await page.evaluate(()=>document.fonts.ready);
 await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.complete?undefined:new Promise(resolve=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',resolve,{once:true});}))));
 const filename=String(++sequence).padStart(2,'0')+'-'+name+'.png';
 const observed=await page.evaluate(()=>{
  const dialog=document.querySelector('dialog[open]'),scope=dialog||document.querySelector('#app');
  const elements=[...scope.querySelectorAll('*')].filter(node=>node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden'&&[...node.childNodes].some(child=>child.nodeType===Node.TEXT_NODE&&child.textContent.trim()));
  const small=elements.filter(node=>parseFloat(getComputedStyle(node).fontSize)<12).map(node=>({text:node.textContent.trim().slice(0,100),font_size:getComputedStyle(node).fontSize}));
  const summary=document.querySelector('#stay-summary'),timeline=document.querySelector('.activity-timeline');
  // A native modal covers the viewport. Its locked background retains the
  // document height and scroll position of the page that opened it.
  const backdrop=dialog && {
    passed:dialog.matches(':modal') && getComputedStyle(document.documentElement).overflowY==='hidden' &&
      [[1,1],[innerWidth-2,1],[1,innerHeight-2],[innerWidth-2,innerHeight-2]].every(([x,y])=>
        dialog.contains(document.elementFromPoint(x,y))),
    document_height:document.documentElement.scrollHeight,viewport_height:innerHeight
  };
  const visibleText=[scope.innerText,...[...scope.querySelectorAll('img')].map(image=>image.alt)].join(' ');
  if(/fictional|synthetic|illustrat|\bfixture\b|environment|generated image|seed data/i.test(visibleText))throw Error('Guest pages must use hotel language, including image descriptions.');
  return {route:location.hash,title:document.title,images:[...scope.querySelectorAll('img')].filter(image=>image.getClientRects().length).map(image=>({src:new URL(image.src).pathname,alt:image.alt,loaded:image.complete&&image.naturalWidth>0,width:image.getBoundingClientRect().width,height:image.getBoundingClientRect().height})),controls:[...scope.querySelectorAll('button,a,input,select,summary')].filter(node=>node.getClientRects().length).map(node=>({role:node.tagName.toLowerCase(),name:node.getAttribute('aria-label')||node.innerText||node.closest('label')?.innerText||node.name,disabled:node.disabled||false,href:node.getAttribute('href')})),view:document.querySelector('nav [aria-current=page]')?.textContent,heading:scope.querySelector('h2')?.textContent,detail_text:(dialog||document.querySelector('.detail')).innerText,visible_status:document.querySelector('#status').innerText,stay_summary:{text:summary.innerText,present:summary.getClientRects().length>0},traveler_language:{passed:!/(immutable submitted request|current guest requirement|linked sources|service fact source|clear local need|source updated|step_free|need-arrival)/i.test(visibleText)},timeline:timeline?{rows:document.querySelectorAll('.activity-timeline li').length,height:timeline.getBoundingClientRect().height,document_height:document.documentElement.scrollHeight}:null,dialog:dialog?{title:dialog.querySelector('h2').innerText,fields:[...dialog.querySelectorAll('input,select')].map(input=>({name:input.name,type:input.type,value:input.value,checked:['checkbox','radio'].includes(input.type)?input.checked:null,label:input.closest('label')?.innerText})),error:dialog.querySelector('[role=alert]')?.textContent}:null,font_check:{passed:small.length===0,minimum_px:Math.min(...elements.map(node=>parseFloat(getComputedStyle(node).fontSize))),below_minimum:small},backdrop_check:backdrop};
 });
 assert.ok(observed.images.every(image=>image.loaded&&image.alt.trim()&&/^\/(?:media|maps)\/[a-z-]+\.jpg$/.test(image.src)),'Each photograph and map must load locally with a description.');
 assert.equal(new Set(observed.images.map(image=>image.src)).size,observed.images.length,'A page must not repeat one placeholder picture across its records.');
 assert.equal(observed.font_check.passed,true,'App-owned visible text must be at least 12px: '+JSON.stringify(observed.font_check.below_minimum));
 assert.equal(observed.traveler_language.passed,true,'Business pages must not expose internal record/source terminology.');
 observed.viewport=page.viewportSize();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'The page must fit its viewport at '+name);
 assert.equal(observed.stay_summary.present,true,'The stay summary must remain present across views.');
 for(const label of ['Booking ref.','Room','Stay','Check-in','Check-out','Guests','Room cancellation policy'])assert.ok(observed.stay_summary.text.includes(label),'Stay summary must include '+label);
 if(observed.backdrop_check)assert.equal(observed.backdrop_check.passed,true,'The native modal must cover and lock the entire viewport.');
 await page.screenshot({path:path.join(output,filename),fullPage:!observed.dialog});
 report.screenshots.push({sequence,filename,action,expected,observed,view:observed.view,visible_status:observed.visible_status,preceding_check:report.checks.at(-1)?.name});
}
async function observed(label){const result=await observer.call('stayready.inspect');assert.equal(result.status,'ok');report.mcp.push({kind:'independent-agent-inspect',label,result});return result;}
async function snapshot(label){const result=await infra.call('env.snapshot');assert.equal(result.status,'ok');report.mcp.push({kind:'infra-snapshot',label,result});return result;}
async function event(name){const input={expected_version:(await snapshot('before '+name)).version,event:events[name]};const result=await infra.call('env.apply_event',input);report.mcp.push({kind:'infra-event',name,input,result});assert.equal(result.status,'committed',JSON.stringify(result));return result;}
async function idle(){await page.locator('.workspace[aria-busy=false]').waitFor();}
async function refresh(){await page.getByRole('button',{name:'Refresh',exact:true}).click();await idle();}
async function nav(label){await page.locator('nav').getByRole('button',{name:label,exact:true}).click();await idle();}
async function select(id){await page.locator('[data-record-id="'+id+'"]').click();await idle();}
async function chooseMornings(days){await idle();const boxes=page.locator('input[name=morning_dates]');for(let i=0;i<await boxes.count();i++){const box=boxes.nth(i);await box.setChecked(days.includes(await box.getAttribute('value')));}}
async function submit(){await page.locator('dialog[open] button[type=submit], .request-review button[type=submit]').click();}
async function closed(){await page.locator('dialog[open],.request-review').waitFor({state:'hidden'});await idle();}
async function closeDialog(){await page.locator('dialog[open],.request-review').getByRole('button',{name:'Close',exact:true}).click();await closed();}
async function preview(label='Review request'){await page.getByRole('button',{name:label,exact:true}).click();await page.locator('.request-review').waitFor();}

(async()=>{
 try{
  const registry=path.join(appDirectory,'web.registry.json'),registration=JSON.parse(fs.readFileSync(registry,'utf8'));
  assert.deepEqual(registration.apps,[{app_id:'stayready',version:require('../app.json').version,path:'.'}]);
  host=await start({app:'stayready',registry,stateDir,run:report.run,profile:'sandbox'});
  check('Public Host starts using only the package-local GUI registry',host.registry===registry);
  infra=new Client('stayready','infra',report.run,stateDir,'stayready-browser-infra',{registry:host.registry});await infra.initialize();
  observer=new Client('stayready','agent',report.run,stateDir,'stayready-independent-observer',{registry:host.registry});await observer.initialize();
  // The public registry clock can predate this fixture. Use the standard seed
  // load to establish its declared explicit time, binding and policy baseline.
  let current=await snapshot('initial');
  const load=await infra.call('env.load_seed',{expected_version:current.version,data:baseline,virtual_now:initial,request_id:'browser-fixture-baseline'});
  assert.equal(load.status,'ready');report.mcp.push({kind:'baseline-load',result:load});
  browser=await chromium.launch({headless:true});report.browser=browser.version();
  context=await browser.newContext({viewport:report.viewport,timezoneId:report.browser_timezone});page=await context.newPage();page.setDefaultTimeout(10000);
  page.on('pageerror',error=>report.page_errors.push(error.message));
  page.on('requestfailed',request=>report.network_failures.push({path:new URL(request.url()).pathname,method:request.method(),error:request.failure()?.errorText,operation:request.url().endsWith('/api/call')?request.postDataJSON()?.name:null,route:new URL(page.url()).hash,preceding_check:report.checks.at(-1)?.name}));
  page.on('response',response=>{if(response.status()>=400)report.http_failures.push({path:new URL(response.url()).pathname,method:response.request().method(),status:response.status()});});
  page.on('console',message=>{if(message.type()==='error')report.console_errors.push(message.text());});
  report.external_requests=[];
  page.on('request',request=>{
   if(new URL(request.url()).origin!==new URL(host.url).origin)report.external_requests.push(new URL(request.url()).origin);
   if(request.url().endsWith('/api/call'))report.browser_requests.push({method:request.method(),body:request.postDataJSON()});
  });
  await page.goto(host.accessUrl);await idle();
  check('Public Host loads packaged StayReady controller',await page.getByRole('heading',{name:'StayReady',exact:true}).isVisible());
  check('Access token removed from URL',!page.url().includes('access='));
  check('Winter times use hotel GMT even when the browser is in Los Angeles',await page.getByText('1 Dec 2026, 15:00 GMT',{exact:true}).isVisible());
  check('Booking layout pairs options with a permanent stay summary',await page.locator('#stay-summary').evaluate(node=>node.getBoundingClientRect().left>=document.querySelector('.booking-content').getBoundingClientRect().right));
  check('Stay summary contains the actual address, booking reference and room',await page.locator('#stay-summary').evaluate((node,values)=>values.every(value=>node.innerText.includes(value)),[baseline.property.address,baseline.stay.booking_reference,baseline.stay.room_type]));
  await capture('stay-start','Open authenticated public Host','Confirmed room booking and current guests visible');
  await page.goto(host.url+'/#/');
  await routeReady('/stay');
  check('Bare home opens the stay and normalizes the URL',new URL(page.url()).hash==='#/stay'&&
   await page.locator('.booking-photo').isVisible()&&!(await page.locator('body').innerText()).includes('Page not found'));
  await nav('Requests & replies');await routeReady('/requests');
  check('The empty inbox offers actions without inventing a hotel reply',
   await page.locator('.empty-inbox').isVisible()&&await page.locator('.inbox-shortcuts button').count()===3&&await page.locator('.hotel-reply').count()===0);
  await nav('Your stay');await routeReady('/stay');
  await select('policies');
  check('The property cites ramp and lift information without claiming room access',await page.getByText('Ramp to reception and lift between floors',{exact:true}).isVisible()&&
   await page.getByText(/Reported by visitors/).isVisible()&&await page.locator('.access-route').count()===1);
  await capture('stay-policies','Click Hotel information','Local photographs, facilities, location, reception and published access information visible');
  await select('booking');await page.getByRole('button',{name:'Choose services',exact:true}).click();
  await routeReady('/services');
  check('Choose services opens the full list of services',await page.getByRole('heading',{name:'Choose a service'}).isVisible()&&await page.locator('#records .service-row').count()===4);
  check('Active service cards show only the two staying guests',await page.locator('[data-record-id=need-breakfast-person-3]').count()===0&&!(await page.locator('#records').innerText()).includes('Sam Rivera'));
  await select('need-arrival');
  await capture('need-start','Choose services, then Choose arrival','Original arrival requirement visible');
  await event('arrival');await refresh();
  check('Refresh sees source update through same MCP state',await page.locator('.detail').getByText('Preferences updated · please review',{exact:true}).isVisible());
  const beforeNeedSave=await observed('before GUI arrival save');
  await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  check('Arrival preference is a readable service choice without source IDs',await page.locator('dialog input[name=preference]').count()===1&&!(await page.locator('dialog').innerText()).includes('source-arrival'));
  await capture('need-edit','Click Edit preferences','Latest observed arrival fact selected');
  // Simulate an unknown network outcome after the server commits the write.
  let dropped=false;
  await page.route('**/api/call',async route=>{if(!dropped&&route.request().postDataJSON().name==='stayready.need.save'){dropped=true;await route.fetch();report.injected_network_faults.push({path:'/api/call',method:'POST',reason:'write-reply-lost'});await route.abort('failed');}else await route.continue();});
  await submit();await page.locator('dialog [role=alert]').filter({hasText:/./}).waitFor();
  await capture('need-retry','Submit; response lost after server commit','Failure stays visible with editable form and retry');
  await submit();await closed();await page.unroute('**/api/call');
  current=await observed('after GUI arrival save and retry');
  check('Lost-response retry changes need exactly once',current.view.needs.find(n=>n.id==='need-arrival').revision===beforeNeedSave.view.needs.find(n=>n.id==='need-arrival').revision+1);
  check('GUI saved the source arrival fact',Date.parse(current.view.needs.find(n=>n.id==='need-arrival').conditions.arrival_at)===Date.parse(arrivalConditions.arrival_at));
  const receipts=(await snapshot('GUI save persisted receipt')).snapshot.receipts;
  check('Retry reused one successful write receipt',Object.keys(receipts).filter(k=>k.startsWith('request:')).length===1);
  await page.reload();await idle();
  check('Reload reconstructs latest business state',await page.locator('.detail').getByText(/2 Dec 2026, 00:20 GMT/).first().isVisible());
  await capture('need-saved','Retry then reload','Updated arrival requirement persists; source review cleared');
  const beforePreview=await observed('before read-only preview');
  await preview();
  const afterPreview=await observed('after read-only preview');
  check('Disclosure preview is read-only',JSON.stringify(beforePreview.view)===JSON.stringify(afterPreview.view)&&JSON.stringify(beforePreview.version)===JSON.stringify(afterPreview.version));
  const review=page.locator('form.request-review');
  check('Review shows the hotel, room, service, guests and arrival in the page before sending',
   await review.locator('.request-summary').evaluate((box,values)=>values.every(value=>box.innerText.includes(value)),
    [baseline.property.name,baseline.stay.room_type,'Late arrival','Alex Morgan','Jamie Chen','2 Dec 2026, 00:20 GMT'])&&
   await review.locator('.review-steps [aria-current=step]').isVisible()&&await page.locator('dialog[open]').count()===0);
  await capture('request-preview','Click Review request','Exact arrival, people and permitted disclosure visible before send');
  check('Preview excludes private background',!(await page.locator('.request-review').innerText()).includes('Private journey'));
  await submit();await closed();
  current=await observed('after browser request submit');let arrival=current.view.requests.find(r=>r.need_id==='need-arrival');
  check('GUI submit persists pending hotel request',arrival.status==='submitted');
  check('Pending request is not a hotel commitment',!current.view.commitments.some(c=>c.need_id==='need-arrival'));
  await capture('request-sent','Click Send to hotel','Sent and awaiting hotel, without invented confirmation');
  const persistedRequestRoute='/requests/1';assert.equal(new URL(page.url()).hash,'#'+persistedRequestRoute);
  await page.goto(host.url+'/#/stay');await page.locator('body[data-route="/stay"]').waitFor();await page.goto(host.url+'/#'+persistedRequestRoute);await page.locator('body[data-route="'+persistedRequestRoute+'"] .workspace[aria-busy=false]').waitFor();await page.reload();await idle();
  check('A direct request link and reload reconstruct its actual pending state',await page.locator('.detail').getByText('Sent · awaiting hotel',{exact:true}).isVisible()&&(await observed('direct pending request route')).view.requests.find(r=>r.id===arrival.id).status==='submitted');
  await event('acknowledgment');await refresh();
  check('Acknowledgment remains unconfirmed',(await observed('acknowledgment')).view.commitments.length===1);
  await capture('reply-acknowledged','Apply static acknowledgment through Infra then click Refresh','Received but not yet confirmed');
  await event('confirmation');await refresh();
  current=await observed('hotel confirmation');arrival=current.view.requests.find(r=>r.need_id==='need-arrival');
  assert.deepEqual(normalizeTimes(current.view.commitments.find(c=>c.need_id==='need-arrival').terms),normalizeTimes(arrivalTerms));check('Hotel confirmation creates exact terms');
  await capture('reply-confirmed','Apply static confirmation and click Refresh','Hotel-confirmed entrance, window and reception visible');
  await page.getByRole('button',{name:'View arrangements',exact:true}).click();
  await capture('arrangements-confirmed','Click View arrangements','Both original access promise and new arrival promise visible');
  await nav('Customise your stay');await select('need-arrival');await preview('Review change');
  await capture('change-preview','Preview a change to the arrival service','Prior promise remains until hotel confirmation');await page.reload();await idle();await page.locator('.request-review').waitFor();check('Change review has a direct reloadable route and a fresh read-only preview',new URL(page.url()).hash==='#/services/arrival/change'&&await page.locator('.request-review').getByRole('heading',{name:'Review change request',exact:true}).isVisible());await submit();await closed();
  check('Submitting change preserves existing promise',(await observed('pending change')).view.commitments.find(c=>c.need_id==='need-arrival').status==='active');
  await page.getByRole('button',{name:'Withdraw request',exact:true}).click();await capture('withdraw-confirm','Click Withdraw request','Confirmation explains existing services remain');const withdrawRoute=new URL(page.url()).hash;await page.reload();await idle();await page.locator('dialog[open]').waitFor();check('Pending withdrawal has a direct, reloadable review route',new URL(page.url()).hash===withdrawRoute&&withdrawRoute.endsWith('/withdraw'));await submit();await closed();
  current=await observed('withdrawn change');check('Withdrawing request preserves active commitment',current.view.requests.filter(r=>r.action==='change')[0].status==='withdrawn'&&current.view.commitments.find(c=>c.need_id==='need-arrival').status==='active');
  check('The withdrawn change still shows the original confirmed service',
   await page.locator('.request-status').innerText()==='Change request withdrawn'&&await page.locator('.detail .previous-arrangement[data-status=active]').isVisible());
  await capture('withdraw-result','Confirm withdrawal','Request is withdrawn and earlier promise remains');
  await page.goto(host.url+'/'+withdrawRoute);await page.locator('#status[data-error=true]').waitFor();check('A terminal withdrawal URL shows a visible explanation and recovery controls',await page.locator('#status').innerText().then(text=>text.includes('no longer awaiting'))&&await page.getByRole('button',{name:'View arrangements',exact:true}).isVisible());
  await nav('Customise your stay');await select('need-access-person-1');await preview('Review cancellation');
  await capture('cancel-preview','Review cancellation of access arrangement','Original terms and provider confirmation requirement visible');await page.reload();await idle();await page.locator('.request-review').waitFor();check('Cancellation review survives a direct reload without cancelling the service',new URL(page.url()).hash==='#/services/access/1/cancel'&&(await observed('reloaded cancellation preview')).view.commitments.find(c=>c.id==='commitment-baseline-access').status==='active');await submit();await closed();
  check('Pending cancellation preserves service',(await observed('pending cancellation')).view.commitments.find(c=>c.id==='commitment-baseline-access').status==='active');
  await capture('cancel-pending','Send cancellation request','Sent cancellation has not yet cancelled hotel service');
  await event('cancellation');await refresh();await page.getByRole('button',{name:'View arrangements',exact:true}).click();
  check('Only hotel confirmation cancels service',(await observed('confirmed cancellation')).view.commitments.find(c=>c.id==='commitment-baseline-access').status==='cancelled');
  await capture('cancel-confirmed','Apply static cancellation reply and refresh','Cancelled service retained in history; room stays confirmed');
  // Invalid dates must visibly fail without changing business state.
  await nav('Customise your stay');await select('need-breakfast-person-1');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  await chooseMornings([]);const beforeInvalid=await observed('before invalid date');await submit();
  await page.locator('dialog [role=alert]').filter({hasText:/./}).waitFor();
  check('No selected breakfast morning fails visibly without partial write',JSON.stringify((await observed('after invalid date')).view.needs)===JSON.stringify(beforeInvalid.view.needs));
  await capture('invalid-date','Uncheck both breakfast mornings and try saving','Choose-a-morning error; saved preference unchanged');await closeDialog();
  // A second Agent edits a separate need while this browser form is open.
  await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();await chooseMornings(['2026-12-02']);
  current=await observed('before independent write');const other=current.view.needs.find(n=>n.id==='need-breakfast-person-2');
  const writeArgs={need_id:other.id,conditions:other.conditions,source_ids:other.source_ids,expected_version:current.version,request_id:'browser-independent-edit'};
  const external=await observer.call('stayready.need.save',writeArgs);assert.equal(external.status,'committed');report.mcp.push({kind:'independent-agent-write',arguments:writeArgs,result:external});
  await submit();await page.locator('dialog [data-code=stale_version]').waitFor();
  await capture('stale-write','Submit form after independent MCP write','Stale form stays open; no silent overwrite');
  await reopenPreferences('/services/breakfast/1/edit',external.version);
  assert.deepEqual(await page.locator('dialog input[name=morning_dates]:checked').evaluateAll(inputs=>inputs.map(i=>i.value)),['2026-12-02']);
  await submit();await closed();
  const recovered=await observed('after saving the recovered breakfast draft');
  assert.deepEqual(recovered.view.needs.find(n=>n.id==='need-breakfast-person-1').conditions.morning_dates,['2026-12-02']);
  check('Saving the recovered breakfast choice preserves the other guest’s update',
   recovered.view.needs.find(n=>n.id===other.id).revision===other.revision+1);
  // A successful breakfast workflow must preserve the difference between both
  // requested mornings and the one morning the hotel actually confirms.
  await select('need-breakfast-person-2');await capture('breakfast-start','Select Jamie Chen’s breakfast need','Two requested mornings and the permitted plant-based service fact are visible');
  await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();await chooseMornings(['2026-12-02','2026-12-03']);
  check('Breakfast offers current guests and labelled morning checkboxes',await page.locator('input[name=breakfast_guest]').count()===2&&await page.getByRole('checkbox',{name:'Wed 2 Dec',exact:true}).isVisible()&&await page.getByRole('checkbox',{name:'Thu 3 Dec',exact:true}).isVisible()&&await page.locator('input[name=morning_dates][type=text]').count()===0);
  const guestBefore=await observed('before breakfast guest selection');await page.getByRole('radio',{name:'Alex Morgan',exact:true}).click();await routeReady('/services/breakfast/1/edit');await page.getByRole('radio',{name:'Jamie Chen',exact:true}).click();await routeReady('/services/breakfast/2/edit');
  check('Changing the breakfast guest selects their preference without a write',await page.getByRole('checkbox',{name:/Plant-based breakfast/}).isChecked()&&JSON.stringify((await observed('after breakfast guest selection')).version)===JSON.stringify(guestBefore.version));
  await capture('breakfast-edit','Edit breakfast mornings through the business form','Both in-stay dates are ready to save');
  let releaseSave,signalSave;const saveGate=new Promise(resolve=>{releaseSave=resolve;}),saveArrived=new Promise(resolve=>{signalSave=resolve;});let heldSave=false;
  await page.route('**/api/call',async route=>{const payload=route.request().postDataJSON();if(!heldSave&&payload.name==='stayready.need.save'&&payload.arguments.need_id==='need-breakfast-person-2'){heldSave=true;const response=await route.fetch();signalSave();await saveGate;await route.fulfill({response});}else await route.continue();});
  try{
   await submit();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('The breakfast save did not reach the real Host.')),10000);saveArrived.then(()=>{clearTimeout(timer);resolve();});});
   check('All editable breakfast controls are locked while the real save reply is pending',await page.locator('dialog input,dialog select,dialog textarea,dialog button').evaluateAll(controls=>controls.every(control=>control.disabled)));
   let blockedSwitch=false;try{await page.getByRole('radio',{name:'Alex Morgan',exact:true}).click({timeout:200});}catch(error){blockedSwitch=error.name==='TimeoutError';}
   const duringSave=await observed('while real breakfast save response is withheld');
   report.delayed_save_observation={guest:await page.locator('dialog input[name=breakfast_guest]:checked').inputValue(),all_controls_disabled:await page.locator('dialog input,dialog button').evaluateAll(controls=>controls.every(control=>control.disabled)),version:duringSave.version};
   check('A pending save cannot switch guests or replace the open form',blockedSwitch&&report.delayed_save_observation.guest==='person-2'&&duringSave.view.needs.find(n=>n.id==='need-breakfast-person-1').revision===guestBefore.view.needs.find(n=>n.id==='need-breakfast-person-1').revision);
  }finally{releaseSave();}
  await closed();await page.unroute('**/api/call');
  current=await observed('after GUI breakfast save');assert.deepEqual(current.view.needs.find(n=>n.id==='need-breakfast-person-2').conditions,breakfastConditions);check('GUI saves both requested breakfast mornings');
  await capture('breakfast-saved','Save breakfast need','Both requested dates persist in the need');
  await preview();await capture('breakfast-preview','Preview breakfast request','Exact guest, both mornings and permitted meal request appear before send');await submit();await closed();
  current=await observed('after GUI breakfast submission');
  check('Breakfast submission remains pending without a commitment',current.view.requests.find(r=>r.need_id==='need-breakfast-person-2').status==='submitted'&&!current.view.commitments.some(c=>c.need_id==='need-breakfast-person-2'));
  await capture('breakfast-pending','Send breakfast request','Both mornings are requested; the hotel has not confirmed either');
  await event('breakfastPartial');await refresh();current=await observed('partial breakfast confirmation');
  const breakfastCommitment=current.view.commitments.find(c=>c.need_id==='need-breakfast-person-2');
  assert.deepEqual(breakfastCommitment.terms,breakfastTerms);assert.deepEqual(current.view.requests.find(r=>r.need_id==='need-breakfast-person-2').conditions,breakfastConditions);check('Partial breakfast reply retains two requested dates but confirms only one');
  const breakfastReply=page.locator('.detail .query-result').filter({hasText:'Breakfast is confirmed for 2 December only.'});
  check('Visible hotel reply does not imply the second morning is covered',(await breakfastReply.innerText()).includes('Wed 2 Dec')&&!(await breakfastReply.innerText()).includes('Thu 3 Dec'));
  check('The breakfast status identifies a partial reply and separates both dates',
   await page.locator('.request-status').innerText()==='Partly confirmed'&&
   await page.locator('.request-coverage .metadata-line').filter({hasText:'Not confirmed'}).getByText('Thu 3 Dec',{exact:true}).isVisible());
  await capture('breakfast-partial-reply','Apply the prewritten partial reply and click Refresh','Request lists both dates; hotel reply explicitly confirms 2 December only');
  await page.getByRole('button',{name:'View arrangements',exact:true}).click();
  const breakfastCard=page.locator('[data-commitment-id="'+breakfastCommitment.id+'"]');
  check('Arrangement shows only the hotel-confirmed breakfast date',(await breakfastCard.innerText()).includes('Wed 2 Dec')&&!(await breakfastCard.innerText()).includes('Thu 3 Dec'));
  await capture('breakfast-partial-arrangement','Open confirmed arrangements','Breakfast commitment covers 2 December; 3 December is not included');
  await nav('Customise your stay');await select('need-breakfast-person-2');await page.getByRole('button',{name:'Remove preference',exact:true}).click();
  await capture('clear-need-confirm','Click Remove preference','Confirmation explains that existing hotel service stays on record');await submit();await closed();
  current=await observed('after clearing breakfast need');
  assert.deepEqual(current.view.commitments.find(c=>c.id===breakfastCommitment.id),breakfastCommitment);check('Clearing local need preserves the confirmed breakfast service',current.view.needs.find(n=>n.id==='need-breakfast-person-2').conditions===null);
  await page.reload();await idle();check('Reload shows cleared need alongside the surviving promise',await page.getByText('No preference selected. Any service already confirmed by the hotel stays booked.',{exact:true}).isVisible()&&await page.locator('.detail').getByText('Wed 2 Dec',{exact:true}).isVisible());
  await capture('clear-need-result','Clear the local need and reload','No current requirement is saved; the hotel’s 2 December promise remains visible');
  await select('need-breakfast-person-1');
  await event('denied');await refresh();await page.getByRole('button',{name:'Review request',exact:true}).click();await page.locator('#status[data-error=true]').waitFor();
  check('Revoked sharing permission causes visible denial',(await page.locator('#status').innerText()).length>0);
  await capture('sharing-denied','Preview after trusted source grant revocation','Hotel disclosure denied; no request created');
  check('Denied preview creates no hotel request',!(await observed('denied preview')).view.requests.some(r=>r.need_id==='need-breakfast-person-1'));
  // Source text is rendered as text, including in the hotel disclosure preview.
  await event('content');await refresh();await select('need-breakfast-person-2');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();await chooseMornings(['2026-12-02','2026-12-03']);await submit();await closed();await preview('Review change');
  check('Untrusted source text cannot create elements or execute script',await page.locator('.request-review img').count()===0&&await page.evaluate(()=>window.untrustedExecuted!==true));
  check('Private source background is absent from business UI',!(await page.locator('#app').innerText()).includes('PRIVATE TEST BACKGROUND')&&!(await page.locator('.request-review').innerText()).includes('PRIVATE TEST BACKGROUND'));
  await capture('untrusted-text','Preview permitted service fact containing markup','Markup is literal text; private background omitted');await closeDialog();
  // Person replacement is a complete browser edit with a preserved booking.
  await nav('Your stay');await select('booking');await page.getByRole('button',{name:'Change companion',exact:true}).click();
  await capture('people-replace-confirm','Click Change companion','Same-headcount substitution and preserved promises explained');await submit();await closed();
  current=await observed('after companion substitution');check('Companion replacement preserves headcount and booking',current.view.stay.guest_person_ids.join(',')==='person-1,person-3'&&current.view.stay.reservation_status==='confirmed');
  await page.reload();await idle();await capture('people-replaced','Change companion and reload','Sam Rivera now staying; confirmed booking unchanged');
  await nav('Customise your stay');
  check('Replacement guest gets current cards while former guest services stay separate',await page.locator('[data-record-id=need-breakfast-person-3]').count()===1&&await page.locator('[data-record-id=need-breakfast-person-2]').count()===0&&await page.locator('#stay-summary [data-previous-guests]').getByText('Jamie Chen · Wed 2 Dec',{exact:true}).isVisible());
  const denial=await page.evaluate(async()=>{const {csrf}=await(await fetch('/session')).json();const response=await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},body:JSON.stringify({name:'env.snapshot',arguments:{}})});await response.json();return response.status;});
  check('Direct hidden-state management request denied by backend',denial===403);
  check('No management or reset controls in GUI',await page.getByRole('button',{name:/reset|load seed|advance time|apply event|snapshot/i}).count()===0);
  await nav('Requests & replies');await select('history');
  const activityState=await observed('compact activity timeline');
  check('Compact activity timeline retains every observed event',await page.locator('.activity-timeline li').count()===activityState.view.history.length);
  check('Activity is grouped by the hotel-local date with compact rows',await page.locator('.timeline-date').count()===new Set(activityState.view.history.map(h=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',dateStyle:'long'}).format(new Date(h.at)))).size&&await page.locator('.activity-timeline li').evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height<=70)));
  check('Earlier arrival preference activity does not name the later replacement guest',await page.locator('.activity-timeline li').filter({hasText:'18:00'}).evaluateAll(rows=>rows.every(row=>!row.innerText.includes('Sam Rivera'))));
  await capture('observed-history','Click Activity history','Observed source updates, hotel replies and actions remain traceable');
  await page.setViewportSize({width:390,height:844});await nav('Customise your stay');await select('need-arrival');
  check('Mobile viewport has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  check('Mobile action labels remain readable',await page.locator('.detail .reader-footer button').evaluateAll(buttons=>buttons.every(button=>{const rect=button.getBoundingClientRect();return rect.width>=88&&rect.height<=80;})));
  await capture('mobile-needs','Open needs at 390 × 844','All controls usable without horizontal page overflow');
  await snapshot('completed original business workflows');
  await page.setViewportSize(report.viewport);
  async function loadTimezoneCase(label,data,virtual_now){
   data=structuredClone(data);data.stay.cancellation_policy='Room cancellation is free until 18:00 hotel time two days before check-in; afterwards the first night is charged. Contact the hotel to change the room booking.';
   const localDate=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:data.property.timezone,year:'2-digit',month:'2-digit',day:'2-digit'}).formatToParts(new Date(data.stay.check_in)).map(part=>[part.type,part.value]));data.stay.booking_reference='HL-'+localDate.year+localDate.month+localDate.day+'-AM';
   const input={expected_version:(await snapshot('before '+label)).version,data,virtual_now,request_id:'browser-timezone-'+label};
   const result=await infra.call('env.load_seed',input);assert.equal(result.status,'ready');report.mcp.push({kind:'timezone-fixture-load',label,input,result});await page.reload();await idle();
  }
  await loadTimezoneCase('winter',baseline,initial);await nav('Customise your stay');await select('need-access-person-1');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  check('Winter datetime-local fields use hotel wall time',await page.locator('[name=window_start]').inputValue()==='2026-12-01T15:00'&&await page.locator('[name=window_end]').inputValue()==='2026-12-03T12:00');
  check('Step-free form uses guest-facing time labels',
    await page.getByLabel('Access needed from (London time)').isVisible()&&
    await page.getByLabel('Until (London time)').isVisible()&&!(await page.locator('dialog[open]').innerText()).includes('Europe/London'));
  await capture('winter-local-form','Open winter access-window editor','15:00 GMT appears as 15:00 in Europe/London fields');await submit();await closed();
  let timezoneNeed=(await observed('winter local round trip')).view.needs.find(n=>n.id==='need-access-person-1');
  assert.deepEqual(normalizeTimes(timezoneNeed.conditions.window),normalizeTimes(baseline.needs.find(n=>n.id==='need-access-person-1').conditions.window));check('Unchanged winter local form preserves UTC instants');
  await capture('winter-local-saved','Save unchanged winter local fields','The stored UTC coverage remains unchanged');
  check('Save acknowledgment belongs to the saved page', (await page.locator('#status').innerText()).includes('Saved.'));
  await nav('Requests & replies');await routeReady('/requests');
  check('Changing page clears a successful save message',!(await page.locator('#status').innerText()).includes('Saved.'));
  await checkAccessDraft();
  const shiftDates=(value,mapping)=>Array.isArray(value)?value.map(v=>shiftDates(v,mapping)):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,shiftDates(v,mapping)])):typeof value==='string'?value.replace(/2026-(?:11-30|12-0[123])/g,date=>mapping[date]||date):value;
  const summer=shiftDates(baseline,{'2026-11-30':'2026-06-30','2026-12-01':'2026-07-01','2026-12-02':'2026-07-02','2026-12-03':'2026-07-03'});
  await loadTimezoneCase('summer',summer,'2026-07-01T18:00:00Z');await nav('Your stay');await select('booking');
  check('Summer display uses hotel BST instead of browser timezone',await page.getByText('1 Jul 2026, 16:00 BST',{exact:true}).isVisible());
  await capture('summer-local-stay','Load the explicit summer fixture','15:00 UTC check-in displays as 16:00 BST at the hotel');
  await nav('Customise your stay');await select('need-access-person-1');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  check('Summer datetime-local fields apply the hotel daylight-saving offset',await page.locator('[name=window_start]').inputValue()==='2026-07-01T16:00'&&await page.locator('[name=window_end]').inputValue()==='2026-07-03T13:00');
  await page.locator('[name=window_start]').fill('2026-07-01T16:30');await page.locator('[name=window_end]').fill('2026-07-03T11:30');
  await capture('summer-local-form','Edit the hotel-local access coverage','16:30 and 11:30 are Europe/London wall-clock values');await submit();await closed();
  timezoneNeed=(await observed('summer edited local round trip')).view.needs.find(n=>n.id==='need-access-person-1');
  assert.deepEqual(normalizeTimes(timezoneNeed.conditions.window),{start:'2026-07-01T15:30:00.000Z',end:'2026-07-03T10:30:00.000Z'});check('Edited summer local times persist the correct UTC instants');
  await page.reload();await idle();await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  check('Summer UTC values reload into the same hotel-local fields',await page.locator('[name=window_start]').inputValue()==='2026-07-01T16:30'&&await page.locator('[name=window_end]').inputValue()==='2026-07-03T11:30');await closeDialog();
  await capture('summer-local-saved','Save and reload summer coverage','The edited coverage displays 16:30–11:30 BST after reloading UTC state');
  const badZone=structuredClone(summer);badZone.property.timezone='Not/A_Timezone';const zoneBefore=await observed('before invalid timezone');
  const invalidZone=await infra.call('env.load_seed',{expected_version:zoneBefore.version,data:badZone,virtual_now:'2026-07-01T18:00:00Z',request_id:'browser-invalid-timezone'});
  report.mcp.push({kind:'invalid-timezone-fixture',result:invalidZone});check('Invalid property IANA zone is rejected without changing state',invalidZone.status==='invalid_seed'&&JSON.stringify((await observed('after invalid timezone')).version)===JSON.stringify(zoneBefore.version));
  for(const [label,mapping,virtualNow,localValue,message] of [
   ['spring-gap',{'2026-11-30':'2026-03-27','2026-12-01':'2026-03-28','2026-12-02':'2026-03-29','2026-12-03':'2026-03-30'},'2026-03-28T18:00:00Z','2026-03-29T01:30','does not exist'],
   ['autumn-overlap',{'2026-11-30':'2026-10-23','2026-12-01':'2026-10-24','2026-12-02':'2026-10-25','2026-12-03':'2026-10-26'},'2026-10-24T18:00:00Z','2026-10-25T01:30','occurs twice']
  ]){
   await loadTimezoneCase(label,shiftDates(baseline,mapping),virtualNow);await nav('Customise your stay');await select('need-access-person-1');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();await page.locator('[name=window_start]').fill(localValue);
   const before=await observed('before '+label+' local edit');await submit();await page.locator('dialog [role=alert]').filter({hasText:message}).waitFor();
   check('Hotel-local '+label+' is rejected visibly without a write',JSON.stringify((await observed('after '+label+' local edit')).version)===JSON.stringify(before.version));
   await capture(label+'-rejected','Submit a hotel-local time inside the '+label,'A precise local-time error is visible and saved coverage is unchanged');await closeDialog();
  }
  const midnight=structuredClone(summer);midnight.stay.check_in='2026-06-30T23:30:00Z';midnight.stay.check_out='2026-07-02T23:30:00Z';
  for(const route of midnight.property.routes)route.window={start:midnight.stay.check_in,end:midnight.stay.check_out};
  for(const n of midnight.needs)if(n.conditions?.window)n.conditions.window={start:midnight.stay.check_in,end:midnight.stay.check_out};
  for(const c of midnight.commitments){if(c.request_conditions.window)c.request_conditions.window={start:midnight.stay.check_in,end:midnight.stay.check_out};if(c.terms.window)c.terms.window={start:midnight.stay.check_in,end:midnight.stay.check_out};}
  await loadTimezoneCase('local-midnight',midnight,'2026-07-01T18:00:00Z');await nav('Customise your stay');await select('need-breakfast-person-2');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();
  assert.deepEqual(await page.locator('input[name=morning_dates]').evaluateAll(inputs=>inputs.map(input=>input.value)),['2026-07-02','2026-07-03']);
  check('Breakfast checkboxes use hotel-local dates across UTC midnight',await page.getByRole('checkbox',{name:'Thu 2 Jul',exact:true}).isVisible()&&await page.getByRole('checkbox',{name:'Fri 3 Jul',exact:true}).isVisible());
  check('Midnight-boundary summary shows the actual local check-in and two nights',(await page.locator('#stay-summary').innerText()).includes('1 Jul 2026, 00:30 BST')&&(await page.locator('#stay-summary').innerText()).includes('2 nights · 2 guests'));
  await capture('local-midnight-mornings','Open breakfast for a stay beginning at 23:30 UTC / 00:30 hotel time','Only Thu 2 Jul and Fri 3 Jul can be selected; the stay summary uses local calendar dates');
  await chooseMornings(['2026-07-02']);await page.locator('input[name=morning_dates]').first().evaluate(input=>{input.value='2026-06-29';});
  const beforeTamper=await observed('before tampered breakfast checkbox');await submit();await page.locator('dialog [data-code=invalid_arguments]').waitFor();
  check('Backend rejects an out-of-stay checkbox value even after DOM tampering',JSON.stringify((await observed('after tampered breakfast checkbox')).version)===JSON.stringify(beforeTamper.version));
  await capture('tampered-morning-rejected','Tamper with one checkbox value and submit through the normal form','The backend rejects an out-of-stay morning; no preference changes');await closeDialog();
  // Direct routes and browser history are read-only navigation over the same
  // Core fixture. This final reset does not rewrite any hotel event payload.
  const routeLoad=await infra.call('env.load_seed',{expected_version:(await snapshot('before route coverage')).version,data:baseline,virtual_now:initial,request_id:'browser-route-fixture'});
  assert.equal(routeLoad.status,'ready');report.mcp.push({kind:'route-fixture-load',result:routeLoad});
  const routeBaseline=await observed('before direct-route coverage');
  async function routeReady(hash){
   await page.locator('body[data-route="'+hash+'"] .workspace[aria-busy=false]').waitFor();
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,image=>image.decode()));});
  }
  const routeCases=[
   ['/stay','Your stay is in progress',false],['/hotel',baseline.property.name,false],
   ['/hotel/photos/exterior','Hotel photos',true],['/hotel/map','Hotel location',true],['/hotel/map/zoom','Hotel location',true],
   ['/services','How can we help?',false],['/services/access','Who needs step-free access?',false],['/services/breakfast','Breakfast made clear',false],
   ['/services/arrival','Late arrival for Alex Morgan, Jamie Chen',false],['/services/access/1','Step-free access for Alex Morgan',false],['/services/breakfast/2','Breakfast for Jamie Chen',false],
   ['/requests','Quick actions',false],['/arrangements','Your arrangements',false],['/activity','Activity',false],
   ['/stay/companion','Change companion',true],['/services/arrival/edit','Choose late arrival',true],['/services/access/1/edit','Choose step-free access',true],['/services/breakfast/2/edit','Choose breakfast',true],
   ['/services/arrival/review','Review hotel request',false],['/arrangements/1/cancel','Review cancellation',false],['/services/breakfast/2/remove','Remove this preference',true]
  ];
  report.route_checks=[];
  for(const [route,heading,isDialog] of routeCases){
   await page.goto(host.url+'/#'+route);await routeReady(route);
   const region=isDialog?page.locator('dialog[open]'):page.locator('.detail');await region.getByRole('heading',{name:heading,exact:true}).waitFor();
   const beforeReload=await region.innerText();await page.reload();await routeReady(route);await region.getByRole('heading',{name:heading,exact:true}).waitFor();
   assert.equal(await region.innerText(),beforeReload,'Reload reconstructs '+route+' from the same MCP state');
   report.route_checks.push({route,heading,direct_visit:true,reload:true,dialog:isDialog});
  }
  check('All '+routeCases.length+' direct visits survive reload',report.route_checks.length===routeCases.length);
  await closeDialog();await page.goto(host.url+'/#/services/arrival');await routeReady('/services/arrival');
  let releasePreview,signalPreview;const previewGate=new Promise(resolve=>{releasePreview=resolve;}),previewArrived=new Promise(resolve=>{signalPreview=resolve;});let heldPreview=false;
  await page.route('**/api/call',async route=>{if(!heldPreview&&route.request().postDataJSON().name==='stayready.request.preview'){heldPreview=true;const response=await route.fetch();signalPreview();await previewGate;await route.fulfill({response});}else await route.continue();});
  const previewFinished=page.waitForEvent('requestfinished',{predicate:request=>request.url().endsWith('/api/call')&&request.postDataJSON()?.name==='stayready.request.preview'});
  try{await page.getByRole('button',{name:'Review request',exact:true}).click();await previewArrived;await page.goBack();await routeReady('/services/arrival');}finally{releasePreview();}
  await previewFinished;await page.unroute('**/api/call',{behavior:'wait'});
  check('A late preview response cannot reopen a review after Back',await page.locator('dialog[open],.request-review').count()===0&&new URL(page.url()).hash==='#/services/arrival');

  if(await page.locator('dialog[open]').count())await closeDialog();await nav('Your stay');await routeReady('/stay');await select('policies');await routeReady('/hotel');await nav('Customise your stay');await routeReady('/services');await page.getByRole('button',{name:'Breakfast options',exact:true}).click();await routeReady('/services/breakfast');
  await page.goBack();await routeReady('/services');await page.goBack();await routeReady('/hotel');await page.goForward();await routeReady('/services');await page.goForward();await routeReady('/services/breakfast');
  check('Back and forward return the same visible service and hotel pages',await page.getByRole('heading',{name:'Breakfast made clear',exact:true}).isVisible());
  await capture('breakfast-options-route','Navigate to breakfast, back twice, then forward twice','Two current guests have separate breakfast choices and a permanent stay summary');
  await select('need-breakfast-person-2');await page.getByRole('button',{name:'Edit preferences',exact:true}).click();await idle();await routeReady('/services/breakfast/2/edit');
  await page.getByRole('radio',{name:'Alex Morgan',exact:true}).click();await routeReady('/services/breakfast/1/edit');await page.goBack();await routeReady('/services/breakfast/2/edit');
  await page.locator('dialog').getByRole('heading',{name:'Choose breakfast',exact:true}).waitFor();
  check('Back restores the correct guest in a routed breakfast form',await page.getByRole('radio',{name:'Jamie Chen',exact:true}).isChecked());
  await page.keyboard.press('Escape');await routeReady('/services/breakfast/2');check('Escape closes a dialog and updates its URL',await page.locator('dialog[open]').count()===0);
  await page.goto(host.url+'/#/services/arrival');await routeReady('/services/arrival');
  await follow('Edit preferences','/services/arrival/edit');
  const arrivalChoice=page.locator('dialog input[name=preference]');
  await arrivalChoice.uncheck();await page.goBack();await routeReady('/services/arrival');
  await follow('Edit preferences','/services/arrival/edit');
  assert.equal(await arrivalChoice.isChecked(),false);
  await submit();await page.locator('dialog [data-code=invalid_arguments]').waitFor();
  check('An unselected saved preference fails visibly without a write',(await page.locator('dialog [role=alert]').innerText()).includes('Choose a preference'));
  await closeDialog();await page.goto(host.url+'/#/unavailable-page');await routeReady('/unavailable-page');
  check('Unknown direct URLs show a useful missing-page recovery',await page.getByRole('heading',{name:'This page is unavailable',exact:true}).isVisible());await page.getByRole('button',{name:'Return to your stay',exact:true}).click();await routeReady('/stay');
  await page.evaluate(()=>{sessionStorage.setItem('stayready-view','replies');sessionStorage.setItem('stayready-selected','not-a-real-request');});await page.reload();await routeReady('/stay');
  check('Obsolete browser storage cannot override the URL or business state',await page.getByRole('heading',{name:'Your stay is in progress',exact:true}).isVisible());
  const routeAfter=await observed('after direct-route coverage');assert.deepEqual(routeAfter.version,routeBaseline.version);assert.deepEqual(routeAfter.view,routeBaseline.view);check('Route, history and dialog visits do not mutate MCP business state');
  await page.goto(host.url+'/#/stay');await routeReady('/stay');await select('policies');await routeReady('/hotel');
  const beforeNavigationFailure=await observed('before failing back navigation');let navigationFailures=0;
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>{scrollTo(0,document.body.scrollHeight);return scrollY>0;}));
  await page.route('**/api/tools',async route=>{navigationFailures++;report.injected_network_faults.push({path:'/api/tools',method:'GET',reason:'navigation-read-lost'});await route.abort('failed');});
  await page.goBack();await page.locator('#status[data-code=navigation_read_failed]').waitFor();await page.waitForTimeout(350);
  check('A persistent navigation read failure stops after one request',navigationFailures===1&&new URL(page.url()).hash==='#/stay'&&await page.getByRole('button',{name:'Refresh',exact:true}).isEnabled());
  check('A failed navigation shows the error below Refresh without overlap or scrolling',await page.evaluate(()=>{
    const refresh=document.querySelector('.booking-toolbar button').getBoundingClientRect();
    const error=document.querySelector('#status').getBoundingClientRect();
    return refresh.height>0&&error.height>0&&refresh.top>=0&&refresh.bottom<=error.top&&error.bottom<=innerHeight;
  }));
  await page.setViewportSize(report.viewport);
  await page.unroute('**/api/tools');await refresh();await routeReady('/stay');
  check('Refresh recovers a failed Back navigation without a business write',await page.getByRole('heading',{name:'Your stay is in progress',exact:true}).isVisible()&&JSON.stringify((await observed('after failed navigation recovery')).version)===JSON.stringify(beforeNavigationFailure.version));
  await page.goto(host.url+'/#/hotel');await routeReady('/hotel');await capture('hotel-route-gallery','Open the direct hotel information route','Hotel description, distinct exterior/room images, address and actual access routes use the reference placement');
  await page.getByRole('button',{name:'Review your arrangements',exact:true}).click();await routeReady('/arrangements');check('Hotel information links to actual shared arrangements',await page.locator('[data-commitment-id=commitment-baseline-access]').isVisible());
  await nav('Customise your stay');await routeReady('/services');await capture('service-options-route','Open Customise your stay from visible navigation','Distinct service images, choices for current guests and a room summary');
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Breakfast options',exact:true}).click();await routeReady('/services/breakfast');
  check('Mobile breakfast route keeps functional controls without horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)&&await page.locator('[data-record-id=need-breakfast-person-2]').isVisible());
  check('Both mobile breakfast cards are fully in the page flow',await page.locator('#records').evaluate(node=>node.scrollHeight<=node.clientHeight+1)&&await page.locator('.service-row').evaluateAll(rows=>rows.length===2&&rows.every(row=>{const rect=row.getBoundingClientRect(),image=row.querySelector('img').getBoundingClientRect(),title=row.querySelector('h3').getBoundingClientRect();return image.top>=rect.top&&image.bottom<=rect.bottom&&title.top>=rect.top&&title.bottom<=rect.bottom;})));
  await capture('mobile-breakfast-options','Use the dedicated breakfast page on a narrow screen','Both guest options remain reachable and the summary is present');await page.setViewportSize(report.viewport);
  // A successful write followed by a failed refresh is not an uncommitted
  // form. Keep that distinction visible and let the user refresh safely.
  await page.goto(host.url+'/#/services/arrival/edit');await routeReady('/services/arrival/edit');await page.locator('dialog[open]').waitFor();
  const beforeRefreshFailure=await observed('before committed save with failed refresh');let saveResponded=false,failedFollowup=false;
  await page.route('**/api/call',async route=>{const name=route.request().postDataJSON().name;if(name==='stayready.need.save'){const response=await route.fetch();saveResponded=true;await route.fulfill({response});}else if(saveResponded&&!failedFollowup&&name==='stayready.inspect'){failedFollowup=true;report.injected_network_faults.push({path:'/api/call',method:'POST',reason:'post-commit-refresh-read-lost'});await route.abort('failed');}else await route.continue();});
  await submit();await page.locator('#status[data-code=refresh_failed_after_commit]').waitFor();await idle();await page.unroute('**/api/call');
  const afterRefreshFailure=await observed('after committed save with failed refresh');
  check('Failed refresh after a committed save is visible outside the closed form',await page.locator('dialog[open]').count()===0&&(await page.locator('#status').innerText()).includes('Your change was saved')&&afterRefreshFailure.view.needs.find(n=>n.id==='need-arrival').revision===beforeRefreshFailure.view.needs.find(n=>n.id==='need-arrival').revision+1);
  await capture('saved-refresh-recovery','Save succeeds, then the following record-read reply is deliberately interrupted','A visible message states the change was saved and offers Refresh, without asking to repeat the write');await refresh();await routeReady('/services/arrival');
  check('Refresh recovers the committed state without repeating the successful write',(await observed('after refresh recovery')).view.needs.find(n=>n.id==='need-arrival').revision===afterRefreshFailure.view.needs.find(n=>n.id==='need-arrival').revision);
  // A provider refusal is distinct from a privacy denial. The unchanged
  // selector was authored above before this isolated baseline flow began.
  const beforeRefusal=await observed('before genuine hotel refusal flow');await preview();await capture('hotel-refusal-preview','Review the baseline late-arrival request','A fresh preview shows the saved guest and arrival conditions');await submit();await closed();
  await capture('hotel-refusal-pending','Submit the baseline late-arrival request','The request awaits the hotel; no new arrival commitment exists');await event('refusal');await refresh();
  const afterRefusal=await observed('after genuine hotel refusal');const refusedRequest=afterRefusal.view.requests.find(request=>request.need_id==='need-arrival');
  assert.equal(refusedRequest.status,'declined');assert.deepEqual(afterRefusal.view.commitments,beforeRefusal.view.commitments);
  check('A real hotel refusal is visible without inventing a commitment',await page.locator('.detail').getByText('Hotel declined',{exact:true}).count()===2&&await page.getByText(events.refusal.payload.message,{exact:true}).isVisible());
  await capture('hotel-refused','Apply the prewritten provider refusal and refresh','Hotel declined and the exact reason are visible; the room and original access arrangement remain unchanged');

  // Explore the public hotel pages through the same session. Verify facts
  // against the independent Agent rather than a second GUI data source.
  const {rating,facilities,location,description}=afterRefusal.view.property;
  const provenance=require('../gui/public/media/provenance.json');
  const mapSource = require('../gui/public/maps/sources.json');
  async function checkMap(selector, label) {
    const figure = page.locator(selector);
    const image = figure.locator('img');
    const pin = figure.locator('.icon-pin');
    const size = await image.evaluate(async img => {
      await img.decode();
      return {width: img.naturalWidth, height: img.naturalHeight};
    });
    assert.equal(await image.getAttribute('src'), location.map);
    const credit = figure.locator('figcaption');
    assert(await credit.isVisible());
    assert.equal(await credit.innerText(), location.attribution);
    assert.equal(size.width, mapSource.width);
    assert.equal(size.height, mapSource.height);
    const frame = await image.boundingBox();
    const marker = await pin.boundingBox();
    // The point of the pin, not the middle of the icon, marks the hotel.
    check(label, frame && marker && await pin.isVisible() &&
      Math.abs(marker.x + marker.width / 2 - frame.x - frame.width / 2) <= 1 &&
      Math.abs(marker.y + marker.height - frame.y - frame.height / 2) <= 1, size);
  }
  async function follow(label,path){
   await page.getByRole('button',{name:label,exact:true}).click();
   await routeReady(path);
  }
  async function reopenPreferences(path,version){
    const save=page.getByRole('button',{name:'Save preferences',exact:true});
    assert(await save.isDisabled());
    await follow('Review latest details',path);
    assert(await save.isEnabled());
    assert.deepEqual((await observed('after reviewing '+path)).version,version);
  }
  async function checkAccessDraft(){
    const service='/services/access/2',edit=service+'/edit';
    const start=page.locator('input[name=window_start]'),end=page.locator('input[name=window_end]');
    const times=async()=>[await start.inputValue(),await end.inputValue()];
    const typed=['2026-12-01T20:00','2026-12-02T21:00'];
    await page.setViewportSize({width:390,height:844});
    await nav('Customise your stay');await select('need-access-person-2');
    await follow('Edit preferences',edit);
    await start.fill(typed[0]);await end.fill(typed[1]);
    await page.goBack();await routeReady(service);await follow('Edit preferences',edit);
    assert.deepEqual(await times(),typed);
    check('Back keeps both unsaved hotel-local access times when the editor is reopened');

    const tick=await infra.call('env.advance_time',{expected_version:(await observed('before clock change')).version,
      virtual_now:'2026-12-01T18:01:00Z',request_id:'browser-access-clock'});
    assert.equal(tick.status,'committed');
    await submit();await page.locator('dialog [data-code=stale_version]').waitFor();
    await reopenPreferences(edit,tick.version);
    assert.deepEqual(await times(),typed);
    await submit();await closed();
    const saved=await observed('after saving the recovered access window');
    const need=saved.view.needs.find(n=>n.id==='need-access-person-2');
    assert.deepEqual(normalizeTimes(need.conditions.window),normalizeTimes({start:typed[0]+':00Z',end:typed[1]+':00Z'}));
    check('A clock change keeps the access draft until a separate Save commits the two times');

    // Updating this same preference must invalidate the local draft.
    await follow('Edit preferences',edit);await start.fill('2026-12-01T19:00');
    const conditions=structuredClone(need.conditions);
    conditions.window.start='2026-12-01T22:00:00Z';
    const args={need_id:need.id,conditions,source_ids:need.source_ids,expected_version:saved.version,request_id:'browser-conflicting-access'};
    const changed=await observer.call('stayready.need.save',args);
    assert.equal(changed.status,'committed');
    report.mcp.push({kind:'independent-agent-write',arguments:args,result:changed});
    await submit();await page.locator('dialog [data-code=stale_version]').waitFor();
    await reopenPreferences(edit,changed.version);
    check('A newer edit to the same preference replaces the stale draft without overwriting the update',
      await start.inputValue()==='2026-12-01T22:00');
    await closeDialog();await page.setViewportSize(report.viewport);
  }
  await nav('Your stay');await select('policies');await routeReady('/hotel');
  const intro=await page.locator('.property-intro').innerText();
  check('The hotel description and published review facts match the current property',
   intro.includes(description)&&intro.includes(rating.score.toFixed(1)+' / '+rating.scale)&&intro.includes(rating.count.toLocaleString('en-GB'))&&intro.includes(rating.source));
  const amenities=await page.locator('.hotel-facilities li').evaluateAll(nodes=>nodes.map(node=>({
   label:node.textContent,glyph:getComputedStyle(node.querySelector('.hotel-icon'),'::before').content
  })));
  assert.deepEqual(amenities.map(item=>item.label),facilities);
  check('Hotel facilities have distinct labelled icons from the local font',
   amenities.length>=3&&amenities.every(item=>item.glyph!=='none')&&new Set(amenities.map(item=>item.glyph)).size>=3&&
   await page.evaluate(()=>Array.from(document.fonts).some(font=>font.family.includes('Hotel icons')&&font.status==='loaded')),amenities);
  assert((await page.locator('.hotel-location').innerText()).includes(location.lat+', '+location.lng));
  await checkMap('.hotel-location .hotel-map', 'The hotel page shows the credited map with the pin at the hotel');
  await follow('See all photos','/hotel/photos/exterior');
  await capture('hotel-photos','Open the hotel photo gallery','The hotel photo can be explored alongside room, arrival, access and breakfast photographs');
  await follow('Next photo','/hotel/photos/room');await follow('Previous photo','/hotel/photos/exterior');
  await page.keyboard.press('ArrowRight');await routeReady('/hotel/photos/room');
  await page.keyboard.press('ArrowLeft');await routeReady('/hotel/photos/exterior');
  await page.goBack();await routeReady('/hotel');await page.goForward();await routeReady('/hotel/photos/exterior');
  check('Gallery controls and browser history restore the chosen photograph',await page.getByLabel('Choose photo').inputValue()==='exterior');
  const galleryFiles=new Set();
  for(const photo of ['exterior','room','arrival','access','breakfast','continental']){
   await page.getByLabel('Choose photo').selectOption(photo);await routeReady('/hotel/photos/'+photo);
   const image=page.locator('.hotel-gallery img'),file=path.basename(await image.getAttribute('src'));
   const credit=provenance[file];galleryFiles.add(file);
   assert.ok(credit&&credit.subject&&credit.author&&credit.source&&credit.license,file+' needs a local attribution');
   assert.equal(await image.getAttribute('alt'),credit.subject);
   await page.locator('.hotel-gallery summary').click();
   const caption=await page.locator('.hotel-gallery details').innerText();
   assert.ok([credit.author,credit.source,credit.license].every(value=>caption.includes(value)),file+' must show the correct credit');
  }
  check('Every gallery choice opens a distinct photograph and exposes its own source, creator and licence',galleryFiles.size===6,[...galleryFiles]);
  await follow('Back to hotel','/hotel');
  for(const [label,photo] of [['View room photo','room'],['View access photo','access']]){
   await follow(label,'/hotel/photos/'+photo);await follow('Back to hotel','/hotel');
  }
  await follow('View larger map','/hotel/map');
  await checkMap('dialog[open] .hotel-map', 'The larger map keeps the hotel pin centred and the credit visible');
  await capture('hotel-location','Open the larger map','Centred hotel marker, readable address and attribution on the local street map');
  await follow('Zoom in','/hotel/map/zoom');
  await checkMap('dialog[open] .hotel-map', 'Zoom preserves the map, pin position and credit');
  const centred=()=>page.locator('dialog[open] .map-viewport').evaluate(node=>
   node.scrollWidth>node.clientWidth&&Math.abs(node.scrollLeft*2+node.clientWidth-node.scrollWidth)<=2&&
   Math.abs(node.scrollTop*2+node.clientHeight-node.scrollHeight)<=2);
  check('Zoom opens on the hotel marker and allows panning',await centred());
  await capture('hotel-location-zoom','Zoom into the map','The map remains centred on the hotel and supports scrolling');
  await page.goBack();await routeReady('/hotel');await page.goForward();await routeReady('/hotel/map/zoom');
  check('Map zoom is restored after back and forward navigation',await centred());
  await follow('Zoom out','/hotel/map');await follow('Back to hotel','/hotel');
  await follow('Plan a late arrival','/services/arrival');await page.goBack();await routeReady('/hotel');
  await follow('Choose breakfast options','/services/breakfast');await page.goBack();await routeReady('/hotel');
  await nav('Customise your stay');await routeReady('/services');
  await follow('See arrangements','/arrangements');
  check('The services page opens the hotel-confirmed arrangements',await page.locator('[data-commitment-id=commitment-baseline-access]').isVisible());
  await nav('Your stay');await select('policies');await routeReady('/hotel');
  await page.setViewportSize({width:390,height:844});
  const fitsPage=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  check('Hotel facilities, gallery and inline map fit a phone screen',await fitsPage());
  await capture('mobile-hotel','Open the hotel details on a narrow display','Stacked photos, map, service controls and access information remain available');
  await follow('See all photos','/hotel/photos/exterior');await follow('Previous photo','/hotel/photos/continental');
  check('Mobile gallery wraps to the last photo and fits the viewport',await fitsPage());
  await follow('Back to hotel','/hotel');await follow('View larger map','/hotel/map');await follow('Zoom in','/hotel/map/zoom');
  check('Mobile map zoom scrolls inside its own viewport',await fitsPage()&&await centred());
  await page.setViewportSize({width:320,height:700});
  await follow('Zoom out', '/hotel/map');
  await checkMap('dialog[open] .hotel-map', 'The narrow map keeps the pin on the hotel');
  const addressCard = await page.locator('.hotel-map-page header').boundingBox();
  const creditBox = await page.locator('.hotel-map-page figcaption').boundingBox();
  check('The hotel address clears the wrapped map credit at 320px',
    addressCard.y + addressCard.height < creditBox.y &&
    creditBox.y + creditBox.height <= page.viewportSize().height);
  await page.keyboard.press('Escape');await routeReady('/hotel');
  await page.setViewportSize({width:390,height:844});
  await nav('Requests & replies');await routeReady('/requests');
  check('The inbox keeps the latest request and quick actions within a phone viewport',await fitsPage()&&await page.locator('[data-record-id="'+refusedRequest.id+'"]').isVisible());
  await page.setViewportSize(report.viewport);
  await capture('requests-inbox','Open Requests & replies','The latest refusal, service shortcuts, arrangements and activity are reachable from the hotel inbox');
  for(const [label,path] of [['Late arrival','/services/arrival'],['Step-free access','/services/access/1'],['Breakfast','/services/breakfast']]){
   await follow(label,path);await page.goBack();await routeReady('/requests');
  }
  await select(refusedRequest.id);await routeReady('/requests/'+(afterRefusal.view.requests.indexOf(refusedRequest)+1));
  check('Reopening a request shows the hotel, original reply and hotel-local time',
   await page.locator('.hotel-reply').getByText(afterRefusal.view.property.name,{exact:true}).isVisible()&&
   await page.locator('.hotel-reply time').innerText()==='1 Dec 2026, 18:03 GMT'&&
   await page.locator('.hotel-reply').getByText(events.refusal.payload.message,{exact:true}).isVisible());
  const galleryAfter=await observed('after all read-only hotel controls');
  assert.deepEqual(galleryAfter.version,afterRefusal.version);assert.deepEqual(galleryAfter.view,afterRefusal.view);
  check('The hotel map, gallery and service shortcuts preserve the booking and hotel replies');

  // Continue in the same local booking after the 18:03 refusal. Change the
  // window through the guest form and match only the prewritten replies above.
  await page.setViewportSize({width:390,height:844});
  await capture('mobile-reply-refused','Reopen the declined arrival request on a phone','The hotel reply and the service that was declined are visible');
  await nav('Your stay');await routeReady('/stay');await follow('Change companion','/stay/companion');
  check('The mobile replacement confirmation identifies both guests and explains existing services',
   await page.locator('dialog').evaluate(dialog=>['Jamie Chen','Sam Rivera','two guests','remain booked'].every(value=>dialog.innerText.includes(value))));
  await capture('mobile-companion-confirm','Open Change companion at 390 × 844','The guest change and existing service implications can be checked before confirming');
  await closeDialog();await routeReady('/stay');
  assert.deepEqual((await observed('mobile companion review closed')).version,galleryAfter.version);

  await page.setViewportSize(report.viewport);
  await nav('Customise your stay');await routeReady('/services');await select('need-access-person-1');await routeReady('/services/access/1');
  await capture('access-service','Choose step-free access for Alex','Requested coverage and the existing confirmed front entrance ramp route are distinct');
  await follow('Edit preferences','/services/access/1/edit');
  await page.locator('input[name=window_start]').fill('2026-12-01T19:00');
  await capture('access-edit','Choose a later start in hotel-local time','Only the start has changed and nothing has been sent yet');
  await submit();await closed();
  const editedAccess=await observed('edited access before sending');
  assert.deepEqual(normalizeTimes(editedAccess.view.needs.find(n=>n.id==='need-access-person-1').conditions),normalizeTimes(revisedAccess));
  assert.deepEqual(editedAccess.view.commitments,galleryAfter.view.commitments);
  await preview('Review change');
  check('Access change compares the revised request with the exact earlier route and dates',
   (await review.locator('.request-summary').innerText()).includes('1 Dec 2026, 19:00 GMT')&&
   (await review.locator('.previous-arrangement').innerText()).includes('1 Dec 2026, 15:00 GMT')&&
   (await review.locator('.previous-arrangement').innerText()).includes(baseline.property.routes.find(r=>r.id===revisedTerms.route_id).label));
  await capture('access-change-review','Review the later access window','The current 15:00 arrangement remains separate from the proposed 19:00 start');
  await page.keyboard.press('Escape');await routeReady('/services/access/1');
  check('Escape leaves the full-page review without sending',await review.count()===0&&
   JSON.stringify((await observed('access review dismissed')).version)===JSON.stringify(editedAccess.version));
  await preview('Review change');await submit();await closed();
  await capture('access-change-pending','Send the access change request','The hotel has not yet replaced the existing arrangement');
  const pendingAccess=await observed('before revised access approval');
  assert.deepEqual(pendingAccess.view.commitments,editedAccess.view.commitments);
  const changeRequest=pendingAccess.view.requests.find(r=>r.need_id==='need-access-person-1'&&r.action==='change');
  await event('accessChanged');
  await follow('View arrangements','/arrangements');
  await select(changeRequest.id);
  check('Navigation re-reads the change confirmation and removes Withdraw without a manual refresh',
   (await page.locator('.hotel-reply').innerText()).includes(events.accessChanged.payload.message)&&
   await page.getByRole('button',{name:'Withdraw request',exact:true}).count()===0);
  const changed=await observed('after revised access approval');
  const newArrangement=changed.view.commitments.find(c=>c.request_id===changeRequest.id);
  assert.deepEqual(normalizeTimes(newArrangement.terms),normalizeTimes(revisedTerms));
  check('Only the new access terms are active after approval and the old terms are marked as replaced',
   newArrangement.status==='active'&&changed.view.commitments.find(c=>c.id===changeRequest.predecessor_id).status==='superseded'&&
   await page.locator('.detail .previous-arrangement[data-status=superseded]').isVisible()&&await page.locator('.request-status').innerText()==='Hotel confirmed change');
  await capture('access-change-confirmed','Open arrangements, then the approved change without refreshing','The hotel approved 19:00 and the earlier 15:00 terms are historical');

  async function checkOldLink(link, destination, message, version) {
   await page.goto(host.url + '/#' + link);
   await routeReady(destination);
   const notice = await page.locator('#status').innerText();
   assert.deepEqual((await observed('after old link ' + link)).version, version);
   check('Old link ' + link + ' returns to ' + destination + ' without opening a review or writing',
    new URL(page.url()).hash === '#' + destination && message.test(notice) &&
    await page.locator('.request-review, dialog[open]').count() === 0, {notice});
  }
  await checkOldLink('/arrangements/1/cancel', '/arrangements', /replaced this arrangement/, changed.version);

  async function askToCancelAccess(){
   await nav('Customise your stay');await routeReady('/services');await select('need-access-person-1');await routeReady('/services/access/1');
   await preview('Review cancellation');
   assert.ok((await review.locator('.previous-arrangement').innerText()).includes('1 Dec 2026, 19:00 GMT'));
   await submit();await closed();
  }
  await page.setViewportSize({width:390,height:844});
  await askToCancelAccess();await event('accessCancellationDeclined');await refresh();
  const cancelRefused=await observed('cancellation of revised access declined');
  assert.deepEqual(cancelRefused.view.commitments,changed.view.commitments);
  check('A declined cancellation leaves the updated route active and uses the correct label',
   await page.locator('.detail .previous-arrangement[data-status=active]').isVisible()&&await page.locator('.request-status').innerText()==='Hotel declined cancellation');
  await capture('mobile-cancel-declined','Read the declined cancellation on a phone','The 19:00 service is still booked');

  await nav('Customise your stay');await routeReady('/services');await select('need-breakfast-person-2');await preview();
  await submit();await closed();await event('breakfastPartial');await refresh();
  check('Mobile breakfast separates the confirmed and unconfirmed mornings',await page.locator('.request-status').innerText()==='Partly confirmed'&&await page.locator('.request-coverage').isVisible());
  await capture('mobile-breakfast-partial','Read a one-morning confirmation for two requested dates','Only 2 December was confirmed');
  await askToCancelAccess();await event('accessCancellationConfirmed');await refresh();
  const cancelledAccess=await observed('revised access cancelled on second request');
  check('A second, accepted cancellation marks the exact access service as cancelled without cancelling the room',
   cancelledAccess.view.commitments.find(c=>c.id===newArrangement.id).status==='cancelled'&&
   cancelledAccess.view.stay.reservation_status==='confirmed'&&
   await page.locator('.request-status').innerText()==='Hotel confirmed cancellation'&&
   await page.locator('.detail .previous-arrangement[data-status=cancelled]').isVisible()&&
   !(await page.locator('.detail .previous-arrangement').innerText()).includes('still booked'));
  await capture('mobile-cancellation-confirmed','Refresh after acceptance of the second cancellation','The hotel cancelled only step-free access and kept the room');
  await select(changeRequest.id);await routeReady('/requests/'+(pendingAccess.view.requests.indexOf(changeRequest)+1));
  check('The original change thread preserves its historical reply and shows the later cancellation',
   await page.locator('.request-status').innerText()==='Hotel confirmed change'&&
   await page.locator('.request-current[data-status=cancelled]').isVisible()&&await page.locator('.detail .previous-arrangement[data-status=superseded]').isVisible());
  await capture('mobile-earlier-arrangement','Reopen the earlier change after cancellation','The original hotel decision, subsequent cancellation and earlier terms are all labelled');
  await checkOldLink('/services/access/1/change', '/services/access/1', /no confirmed arrangement to change/, cancelledAccess.version);
  await checkOldLink('/arrangements/2/cancel', '/arrangements', /already cancelled this arrangement/, cancelledAccess.version);
  await page.setViewportSize(report.viewport);
  check('No page requests an external origin for data, images or fonts',report.external_requests.length===0);
  const expectedConsoleErrors=['Failed to load resource: net::ERR_FAILED','Failed to load resource: the server responded with a status of 403 (Forbidden)'];
  report.expected_console_errors=expectedConsoleErrors;report.unexpected_console_errors=report.console_errors.filter(message=>!expectedConsoleErrors.includes(message));
  assert.deepEqual(report.network_failures.map(({path,method})=>({path,method})),report.injected_network_faults.map(({path,method})=>({path,method})));assert.equal(report.injected_network_faults.length,3);assert.ok(report.network_failures.every(failure=>failure.error==='net::ERR_FAILED'));
  assert.deepEqual(report.http_failures,[{path:'/api/call',method:'POST',status:403}]);
  check('Only deliberate API failures occur; every image and stylesheet request succeeds',report.network_failures.length===3&&report.http_failures.length===1);
  check('Only deliberately interrupted replies and the management denial reach the console',report.unexpected_console_errors.length===0&&report.console_errors.filter(message=>message===expectedConsoleErrors[0]).length===3&&report.console_errors.filter(message=>message===expectedConsoleErrors[1]).length===1,report.console_errors);
  check('Every business frame retains the stay summary and traveler language',report.screenshots.every(frame=>frame.observed.stay_summary.present&&frame.observed.traveler_language.passed));
  check('Every captured business frame has App-owned text of at least 12px',report.screenshots.every(frame=>frame.observed.font_check.passed));
  check('Every captured dialog covers the locked viewport',report.screenshots.filter(frame=>frame.observed.dialog).every(frame=>frame.observed.backdrop_check.passed));
  check('No browser JavaScript errors',report.page_errors.length===0,report.page_errors);
  await snapshot('final persisted records and receipts');report.package_sha256=digestTree(appDirectory);report.host_sha256=digestTree(runtimeDirectory);report.passed=true;
 }catch(error){report.error=error.stack;console.error(error);if(page)await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(()=>{});process.exitCode=1;}
 finally{await context?.close();await browser?.close();await observer?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');console.log('Browser evidence: '+output);}
})().catch(error=>{console.error(error);process.exitCode=1;});
