'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),fs=require('node:fs'),{spawn}=require('node:child_process');
const viewport={width:Number(process.env.PALE_WIDTH||1280),height:Number(process.env.PALE_HEIGHT||850)};
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {june:anchor,since}=require('./history.cjs');
const {runtime,early,observed,closure,agency,accept,business,stable,session,snap,apply,advance,load}=require('./session.cjs');
const run='browser';
const output=process.env.PALE_EVIDENCE_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'civic311-browser-'));
fs.mkdirSync(output,{recursive:true});
async function urlFrom(child){
 return new Promise((resolve,reject)=>{
  let log='';
  const t=setTimeout(()=>{reject(new Error('Web Host startup: '+log));child.kill()},15000);
  child.once('exit',c=>{clearTimeout(t);reject(new Error('Web Host exit '+c+': '+log))});
  for(const stream of [child.stdout,child.stderr])stream.on('data',x=>{
   log+=x.toString();
   const u=log.match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_\-]+/);
   if(u){clearTimeout(t);resolve(u[0]);}
  });
 });
}
(async()=>{
 const f=session();let browser,host,readOnlyHost;
 try{
  const i=await f.make('infra',run),a=await f.make('agent',run);
  await load(i,early);
  host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
  const url=await urlFrom(host);
  const executablePath=process.env.CHROMIUM_PATH||(['/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>fs.existsSync(x)));
  browser=await chromium.launch(executablePath?{executablePath,chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]}:{chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]});const context=await browser.newContext({viewport});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('requestfailed',r=>errors.push(r.method()+' '+new URL(r.url()).pathname+' '+r.failure()?.errorText));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)});
  const click=n=>page.getByRole('button',{name:n,exact:true}).click();
  const reload=async()=>{await page.reload();await ready();};
  const unobserved=p=>p.locator('.fact').filter({has:p.getByText('Request status',{exact:true})}).locator('dd').getByText('—',{exact:true}).waitFor();
  const see=t=>page.getByText(t,{exact:false}).first().waitFor({state:'visible'});
  const ready=()=>page.locator('#app[data-ready=true]').waitFor();
  const noCaseTab=async()=>{
   assert.deepEqual(await page.locator('nav button').allTextContents(),['Look Up Service Requests','Watches and activity','Help']);
   assert.equal(await page.locator('nav').getByText('Case',{exact:true}).count(),0);
  };
  const requestCrumb=page.locator('.trail').getByRole('link',{name:'Service Request Status',exact:true});
  const numberField=page.locator('.fact').filter({has:page.getByText('Service request number',{exact:true})}).locator('dd');
  const captures=[],facts={};
  const measure=process.env.PALE_LAYOUT_FACTS?fs.readFileSync(process.env.PALE_LAYOUT_FACTS,'utf8'):null;
  const measureNames={'evaluation-layout-lookup':'lookup','not-found':'not-found','matched-closed-cave-in-detail':'case-detail','watch-preview':'watch-preview','single-closure':'local-activity'};
  const shot=async(name)=>{const n=String(captures.length+1).padStart(2,'0')+'-'+name+'.png';await page.screenshot({path:path.join(output,n),fullPage:true});captures.push(n);if(measure&&measureNames[name]){const d=await page.evaluate('('+measure+')()');facts[measureNames[name]]={...d,title:await page.title(),url:'Local Web Host '+new URL(page.url()).hash,shot:n}}};
  const extra=async name=>{const n='supplement-'+name+'.png';await page.screenshot({path:path.join(output,n),fullPage:true});return n};
  const supplemental=[];
  const watches=async()=>accept(await business(a,'list_watches')).items;
  const activity=async()=>accept(await business(a,'list_activity')).items;
  const read=async()=>accept(await business(a,'read_case',{id:'C17'})).item;
  await page.goto(url);await ready();
  const icon=await page.locator('link[rel=icon]').getAttribute('href');
  assert.equal(icon,'/favicon.ico');
  const favicon=await page.evaluate(async src=>{
   const response=await fetch(src);
   const image=new Image();image.src=src;await image.decode();
   return {path:src,status:response.status,type:response.headers.get('content-type'),width:image.naturalWidth,height:image.naturalHeight};
  },icon);
  assert.equal(favicon.status,200);assert.equal(favicon.type,'image/x-icon');
  assert.ok(favicon.width>0&&favicon.height>0);
  assert.equal(await page.getByRole('button',{name:'Case',exact:true}).count(),0);
  assert.doesNotMatch(await page.locator('body').innerText(),/demonstration|sandbox|simulated only|workspac[e] state/i);
  assert.equal(await page.locator('.title-band').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 235, 23)');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.getByRole('heading',{name:'See Service Requests on a Map',exact:true}).count(),1);
  const fbox=await page.getByRole('combobox',{name:'Borough'}).boundingBox();
  const rbox=await page.getByRole('group',{name:'Map of the five New York City boroughs'}).boundingBox();
  assert.ok(viewport.width>660?rbox.x+rbox.width<fbox.x:rbox.y+rbox.height<fbox.y);
  assert.equal(await page.locator('canvas').count(),0);
  assert.ok(await page.locator('.map-graphic img').evaluate(im=>im.complete&&im.naturalWidth===960&&im.naturalHeight===1004));
  await see('© OpenStreetMap contributors');
  assert.equal(await page.getByRole('button',{name:'Refresh',exact:true}).count(),0);
  await click('Help');await ready();await see('Finding your request number');assert.match(page.url(),/#\/help$/);
  await page.reload();await ready();await see('How to follow a request');
  await click('Back to lookup');await ready();

  const qMap=()=>page.getByRole('button',{name:/^Queens on map/});
  await qMap().focus();await page.keyboard.press('Enter');await ready();
  assert.equal(await qMap().getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('combobox',{name:'Borough'}).inputValue(),'QUEENS');
  const coreQueens=accept(await business(a,'search_cases',{borough:'QUEENS'}));
  assert.equal(await page.getByRole('button',{name:/^Open (?:C|R)\d/}).count(),coreQueens.items.length);
  supplemental.push(await extra('map-borough-filter'));
  await qMap().click();await ready();
  assert.equal(await qMap().getAttribute('aria-pressed'),'false');
  await page.getByRole('link',{name:'Where is my request number?'}).click();await ready();
  await see('Finding your request number');await click('Back to lookup');await ready();
  await page.getByRole('textbox',{name:'Service request number'}).fill('06468088');
  await click('Search cases');await see('Service request 06468088 was not found.');
  supplemental.push(await extra('legacy-lookup'));
  await click('Try again');await ready();await page.getByRole('textbox',{name:'Service request number'}).fill('C17');
  await click('Search cases');await ready();
  await click('Open C17');await unobserved(page);
  await click('Look Up Service Requests');await ready();
  await shot('lookup');
  await page.getByRole('textbox',{name:'Service request number'}).fill('absent');
  await click('Search cases');await see('Service request absent was not found.');
  const missingURL=page.url();assert.ok(missingURL.includes('case_id=absent'));
  await page.reload();await see('Service request absent was not found.');
  assert.match(page.url(),/#\/not-found\?/);await shot('not-found');
  await page.goBack();await ready();
  assert.equal(await page.getByRole('textbox',{name:'Service request number'}).inputValue(),'');
  await page.goForward();await see('Service request absent was not found.');assert.equal(page.url(),missingURL);
  await click('Try again');await ready();
  await page.getByRole('textbox',{name:'Service request number'}).fill('');
  await page.getByRole('combobox',{name:'Borough'}).selectOption('QUEENS');

  await click('Apply filters');assert.equal(await page.getByRole('button',{name:'Open C18',exact:true}).count(),0);await click('Open C17');
  await unobserved(page);assert.equal((await read()).agency,null);const caseURL=page.url();await shot('case-before-observation');
  assert.match(caseURL,/#\/request\?request=C17(?:&|$)/);
  await noCaseTab();
  const shown=await numberField.innerText();
  assert.equal(shown,'C17');
  assert.equal(accept(await business(a,'read_case',{id:shown})).item.case_id,shown);
  assert.equal(accept(await business(a,'search_cases',{case_id:shown})).items[0].case_id,shown);
  await page.reload();await unobserved(page);
  const direct=await page.context().newPage();
  await direct.goto(caseURL);await direct.getByRole('heading',{name:'Service Request Status'}).waitFor();
  await unobserved(direct);
  await direct.close();
  const separate=await browser.newContext({viewport});const firstAccess=await separate.newPage();
  const deep=new URL(url);deep.hash+=('&route='+encodeURIComponent(new URL(caseURL).hash.slice(1)));
  await firstAccess.goto(deep.href);await firstAccess.getByRole('heading',{name:'Service Request Status'}).waitFor();
  await unobserved(firstAccess);
  assert.equal(firstAccess.url(),caseURL);assert.ok(!firstAccess.url().includes('access='));
  await separate.close();
  const before=stable(await snap(i));
  accept(await apply(i,{...closure,at:'2026-11-21T13:59:00Z'}),'invalid_event');
  assert.deepEqual(stable(await snap(i)),before);
  await advance(i,observed,'observe-browser');
  await reload();await page.locator('.fact').filter({has:page.getByText('Request status',{exact:true})}).locator('dd').getByText('Open',{exact:true}).waitFor();assert.equal((await read()).status,'open');
  await click('Subscribe');
  await noCaseTab();
  assert.equal(await requestCrumb.count(),1);
  assert.ok((await page.getByRole('checkbox',{name:'Agency closure'}).boundingBox()).width<32);
  supplemental.push(await extra('watch-settings'));
  await click('Preview watch');await see('Select at least one change.');
  await page.getByRole('checkbox',{name:'Agency closure'}).check();
  const watchURL=page.url();assert.match(watchURL,/#\/watch\?/);
  await page.reload();await ready();
  assert.equal(await page.getByRole('checkbox',{name:'Agency closure'}).isChecked(),true);
  await click('Preview watch');await see('Review watch for C17');const previewURL=page.url();assert.match(previewURL,/#\/preview\?/);
  await page.reload();await see('Review watch for C17');assert.deepEqual(await watches(),[]);
  await page.goBack();await ready();assert.equal(page.url(),watchURL);
  assert.equal(await page.getByRole('checkbox',{name:'Agency closure'}).isChecked(),true);
  await page.goForward();await see('Review watch for C17');assert.equal(page.url(),previewURL);
  await click('Back to watch settings');await ready();await click('Preview watch');await see('Review watch for C17');
  await noCaseTab();assert.equal(await requestCrumb.count(),1);
  await shot('watch-preview');
  await click('Discard preview');await see('Nothing saved.');assert.deepEqual(await watches(),[]);
  assert.deepEqual(await activity(),[]);await shot('discard-no-write');
  await click('Subscribe');await page.getByRole('checkbox',{name:'Agency closure'}).check();
  await click('Preview watch');await click('Confirm watch');await see('Watch saved.');
  assert.deepEqual((await watches())[0].change_types,['resolved']);await shot('saved-watch');
  await click('Edit watch');await click('Preview watch');await see('Choose a different set of changes');
  await page.getByRole('checkbox',{name:'Reopened'}).check();
  await click('Preview watch');
  await advance(i,'2026-11-21T14:00:30Z','invalidate-preview');
  await click('Confirm watch');await see('The account was updated. Review this confirmation and try again.');await ready();
  assert.deepEqual((await watches())[0].change_types,['resolved']);await shot('stale-preview');
  await requestCrumb.click();await see('Watching: Agency closure');
  accept(await apply(i,agency),'committed');
  await reload();await see('Department of Environmental Protection');assert.equal((await read()).agency,'DEP');assert.deepEqual(await activity(),[]);
  await shot('unmatched-agency');
  accept(await apply(i,closure),'committed');assert.equal((await apply(i,closure)).duplicate,true);
  await click('Watches and activity');await see('The agency closed this case. This is not proof of repair.');assert.equal((await activity()).length,1);
  assert.equal(await page.locator('.reminder p').first().innerText(),(await activity())[0].message);
  await shot('single-closure');
  await click('Acknowledge C17');await see('Activity acknowledged.');
  assert.ok((await activity())[0].acknowledged_at);await shot('acknowledged');
  await click('Open C17');
  await click('Edit watch');await page.getByRole('checkbox',{name:'Reopened'}).check();
  await click('Preview watch');await click('Confirm watch');await see('Watch saved.');
  assert.deepEqual((await watches())[0].change_types,['reopened','resolved']);await shot('edited-watch');
  await click('Remove watch');await ready();assert.match(page.url(),/#\/remove\?/);
  await page.reload();await see('Remove watch for C17?');
  await noCaseTab();assert.equal(await requestCrumb.count(),1);
  const keep=page.getByRole('button',{name:'Keep watch',exact:true}), confirm=page.getByRole('button',{name:'Confirm removal',exact:true});
  const k=await keep.boundingBox(),r=await confirm.boundingBox();
  assert.ok(Math.max(r.x-k.x-k.width,r.y-k.y-k.height)>=8,JSON.stringify({k,r}));
  await shot('remove-gap');
  await click('Keep watch');await see('Watching: Agency closure, Reopened');assert.equal((await watches()).length,1);
  await click('Remove watch');await click('Confirm removal');await see('Watch removed.');
  assert.deepEqual(await watches(),[]);assert.equal((await activity()).length,1);await shot('removed-watch');
  await click('Watches and activity');await see('Acknowledged');
  const activityURL=page.url();await page.reload();await ready();await see('Acknowledged');assert.equal(page.url(),activityURL);
  supplemental.push(await extra('acknowledged-after-reload'));
  accept(await i.call('env.reset',{expected_version:(await snap(i)).version}),'ready');
  await reload();await see('No activity yet.');assert.deepEqual(await activity(),[]);assert.equal((await read()).status,'unknown');
  await shot('reset');
  const evaluation=require('../data/evaluation-v1.json');
  accept(await i.call('env.load_seed',{data:evaluation,bundle:{dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}},virtual_now:since(anchor.created_at,10),request_id:'evaluation-browser',expected_version:(await snap(i)).version}),'ready');
  await page.goto(new URL('/#/lookup',url).href);await ready();await shot('evaluation-lookup');
  await page.getByRole('combobox',{name:'Problem Area',exact:true}).selectOption('Street Condition');
  await page.getByRole('combobox',{name:'Problem',exact:true}).selectOption(anchor.descriptor);
  await click('Apply filters');await ready();
  await click('Open '+anchor.case_id);await see(anchor.descriptor);
  await click('Look Up Service Requests');await ready();
  const monthDate=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'America/New_York'});
  const parts=Object.fromEntries(monthDate.formatToParts(new Date(anchor.created_at)).map(p=>[p.type,p.value]));
  await page.getByLabel('Date from',{exact:true}).fill(parts.year+'-'+parts.month+'-01');
  await page.getByLabel('Date to',{exact:true}).fill(parts.year+'-'+parts.month+'-30');
  await click('Apply filters');await ready();await click('Open '+anchor.case_id);await see(anchor.descriptor);
  await click('Look Up Service Requests');await ready();
  const first=await page.getByRole('button',{name:/^Open (?:C|R)\d/}).first().textContent();
  await click('Next cases');await ready();
  assert.notEqual(await page.getByRole('button',{name:/^Open (?:C|R)\d/}).first().textContent(),first);
  const pageTwo=page.url();await page.reload();await ready();assert.equal(page.url(),pageTwo);
  assert.notEqual(await page.getByRole('button',{name:/^Open (?:C|R)\d/}).first().textContent(),first);await shot('evaluation-page-two');
  await click('Previous cases');await ready();
  assert.equal(await page.getByRole('button',{name:/^Open (?:C|R)\d/}).first().textContent(),first);
  await page.getByRole('textbox',{name:'Service request number'}).fill(anchor.case_id);await click('Search cases');await click('Open '+anchor.case_id);
  await see('Date Closed');await see(anchor.descriptor);await shot('evaluation-derived-open');
  await advance(i,anchor.recorded_closed_at,'evaluation-projected-close');await reload();
  await see('Date Closed');await page.locator('.fact').filter({has:page.getByText('Request status',{exact:true})}).locator('dd').getByText('Closed',{exact:true}).waitFor();await shot('evaluation-recorded-close');
  assert.equal(accept(await business(a,'read_case',{id:anchor.case_id})).item.status,'closed');
  assert.equal((await activity()).length,0);

  // Category, descriptor, borough and closed state match the live public intersection reference.
  // These are separate records; the case ID shown below is the local Core ID.
  const matched=evaluation.cases.find(x=>x.case_id==='R202608-06');
  assert.equal(matched.descriptor,'Cave-in');
  await advance(i,matched.recorded_closed_at,'matched-closed-cave-in');
  await page.goto(new URL('/#/lookup',url).href);await ready();
  await page.getByRole('textbox',{name:'Service request number'}).fill(matched.case_id);
  await click('Search cases');await click('Open '+matched.case_id);
  await see('Date Closed');await page.locator('.fact').filter({has:page.getByText('Request status',{exact:true})}).locator('dd').getByText('Closed',{exact:true}).waitFor();await see('Cave-in');
  const matchedRead=accept(await business(a,'read_case',{id:matched.case_id})).item;
  assert.equal(matchedRead.status,'closed');assert.equal(matchedRead.category,'Street Condition');
  assert.equal(matchedRead.descriptor,'Cave-in');assert.equal(matchedRead.borough,'BROOKLYN');
  assert.equal((await activity()).length,0);assert.equal((await watches()).length,0);
  assert.equal(await page.getByRole('heading',{name:'Agency Feedback',exact:true}).count(),1);
  await see('No agency feedback available.');
  assert.equal(await page.locator('.request-detail').evaluate(e=>getComputedStyle(e).borderWidth),'0px');
  const buttonBox=await page.getByRole('button',{name:'Subscribe',exact:true}).boundingBox(), detailBox=await page.locator('.request-detail').boundingBox();
  assert.ok(buttonBox.y+buttonBox.height < detailBox.y);
  const dateCells=await page.locator('.fact-row').nth(1).locator('.fact').evaluateAll(cells=>cells.map(el=>({label:el.querySelector('dt').textContent,x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y})));
  assert.deepEqual(dateCells.map(cell=>cell.label),['Date reported','Date Closed']);
  assert.equal(dateCells[0].y,dateCells[1].y);assert.ok(dateCells[0].x<dateCells[1].x);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const loc=page.getByRole('region',{name:'Request location',exact:true});
  const names=['BRONX','MANHATTAN','QUEENS','BROOKLYN','STATEN ISLAND'];
  const marker=loc.locator('.request-borough-marker');
  assert.equal(await marker.count(),1);
  assert.ok((await marker.getAttribute('class')).includes('borough-'+names.indexOf(matchedRead.borough)));
  assert.ok(await loc.locator('img').evaluate(im=>im.complete&&im.naturalWidth===960&&im.naturalHeight===1004));
  assert.equal(await loc.locator('img').getAttribute('src'),'/nyc-basemap.jpg');
  assert.match(await loc.innerText(),/approximate area, not an exact address/);
  assert.match(await loc.innerText(),/© OpenStreetMap contributors/);
  const mapBox=await loc.boundingBox(), feedbackBox=await page.getByRole('region',{name:'Agency Feedback',exact:true}).boundingBox();
  assert.ok(detailBox.y+detailBox.height<=mapBox.y && mapBox.y+mapBox.height<=feedbackBox.y);
  assert.equal(await loc.locator('button,canvas').count(),0);
  await shot('matched-closed-cave-in-detail');
  await page.reload();await see('Date Closed');await see('Cave-in');
  assert.deepEqual(accept(await business(a,'read_case',{id:matched.case_id})).item,matchedRead);

  accept(await apply(i,{event_id:'candidate-admin-feedback',at:since(matched.recorded_closed_at,10),operation:'civic311.case_admin_updated',
   payload:{case_id:matched.case_id,update_code:'record_corrected'}}),'committed');
  await reload();await page.getByRole('region',{name:'Agency Feedback',exact:true}).getByText('The agency corrected this record.',{exact:true}).waitFor();
  assert.equal(accept(await business(a,'read_case',{id:matched.case_id})).item.admin_update_code,'record_corrected');
  assert.equal((await activity()).length,0);assert.equal((await watches()).length,0);
  supplemental.push(await extra('agency-feedback'));
  const firstObs=accept(await business(a,'read_case',{id:matched.case_id})).item;
  assert.equal(firstObs.closed_at,matched.recorded_closed_at);
  assert.equal(await page.locator('.fact dt').first().evaluate(n=>getComputedStyle(n).fontWeight),'700');
  assert.equal(await page.locator('.fact dd').first().evaluate(n=>getComputedStyle(n).fontWeight),'400');
  assert.doesNotMatch(await page.locator('body').innerText(),/status source|city source capture|recorded closure \(source\)/i);
  await advance(i,'2026-11-28T17:00:00Z','evaluation-layout-date');
  await click('Look Up Service Requests');await ready();
  const totals=await Promise.all(['BRONX','MANHATTAN','QUEENS','BROOKLYN','STATEN ISLAND'].map(async borough=>
    (accept(await business(a,'search_cases',{borough,limit:1}))).total));
  assert.ok(totals.reduce((x,y)=>x+y,0)>15);
  assert.deepEqual(await page.locator('.borough').allTextContents(),totals.map(String));
  assert.equal(await page.locator('.results li').count(),15);
  assert.match(await page.locator('.results li').first().innerText(),/R20\d{4}-\d{2}/);
  assert.doesNotMatch(await page.locator('.results').innerText(),/Open C1[78]/);
  assert.ok((await page.locator('.results strong').allTextContents()).some(x=>x!=='Street Condition'));
  await shot('evaluation-layout-lookup');
  await click('Next cases');await ready();
  assert.deepEqual(await page.locator('.borough').allTextContents(),totals.map(String));
  await click('Previous cases');await ready();
  const currentURL=page.url();
  await page.getByLabel('Date from',{exact:true}).fill('2026-11-28');
  await page.getByLabel('Date to',{exact:true}).fill('2026-11-01');
  await click('Apply filters');await see('Choose an end date');
  assert.equal(page.url(),currentURL);
  await click('Clear filters');await ready();

  // Reproduce malformed/absent IDs and public navigation against the review clock.
  const review={favicon,visible:totals.reduce((x,y)=>x+y,0),invalidLinks:[],retries:[],conflicts:[],focus:[],widths:{}};
  const directRoute=async(route,expectedRoute,p=page)=>{
   await p.goto(new URL('/#/'+route,url).href);
   await p.locator('#app[data-route="'+expectedRoute+'"][data-ready=true]').waitFor();
  };
  const focused=async(p,selector)=>{
   try{await p.waitForFunction(s=>document.activeElement===document.querySelector(s),selector,{timeout:10000});}catch(e){console.error('Focus failure',selector,await p.evaluate(()=>({active:document.activeElement.outerHTML.slice(0,200),route:location.hash,ready:document.querySelector('#app').dataset.ready,status:document.querySelector('[role=status]').textContent})));throw e;}
   review.focus.push([new URL(p.url()).hash.split('?')[0],selector]);
  };
  const measureWidth=async(name,p=page)=>{
   const width=await p.evaluate(()=>document.documentElement.scrollWidth);
   assert.equal(width,viewport.width,name);review.widths[name]=width;
  };
  const mainTitle='.title-band h2';
  assert.equal(review.visible,429);
  const untouched=stable(await snap(i));
  await directRoute('nonsense','page-not-found');await focused(page,mainTitle);
  assert.equal(await page.locator(mainTitle).innerText(),'Page not found');
  await measureWidth('unknown-page');supplemental.push(await extra('unknown-page'));
  await reload();await see('Page not found');
  await click('Back to lookup');await focused(page,'#lookup-number');
  await page.goBack();await see('Page not found');
  await page.goForward();await see('Showing 1–15 of 429');
  const reversed='from=2026-11-20&to=2026-11-01';
  for(const suffix of ['', '&borough=BRONX&offset=30']){
   await directRoute('lookup?'+reversed+suffix,'lookup');
   await see('The date range was removed. Choose an end date on or after the start date.');
   assert.equal(new URL(page.url()).hash,suffix?'#/lookup?borough=BRONX':'#/lookup');
   assert.equal(await page.getByLabel('Date from',{exact:true}).inputValue(),'');
   assert.equal(await page.getByLabel('Date to',{exact:true}).inputValue(),'');
   await see('Showing 1–15 of '+(suffix?totals[0]:review.visible));
   await measureWidth('reversed-date'+(suffix?'-filtered':''));
   if(!suffix)supplemental.push(await extra('reversed-dates'));
  }
  await click('Clear filters');await see('Showing 1–15 of 429');
  assert.equal(await page.getByRole('combobox',{name:'Borough'}).inputValue(),'');
  for(const [name,selector] of [['Check request status','#lookup-number'],['Browse matching requests','#matches'],
   ['Service request map','#service-map'],['Filter requests','#borough-filter'],['Your watches','#subscriptions'],
   ['Activity','#activity'],['Finding your request number','#number-help'],['How to follow a request','#subscription-help']]){
   await page.locator('footer').getByRole('button',{name,exact:true}).click();await focused(page,selector);
  }

  for(const bad of ['request?request=%E0%A4%A','lookup?case_id=%E0%A4%A','not-found?case_id=%EF%BF%BD%25A','watch?request=%00abc','preview?request=%FF','remove?request=%25ZZ','request?request=R209912-99','request','request?request=','watch?request=%3Cscript%3E','preview?request=R209912-99','remove?request=R209912-99']){
   await directRoute(bad,'not-found');await focused(page,mainTitle);
   assert.equal(await page.locator(mainTitle).innerText(),'Service Request Not Found');
   assert.doesNotMatch(await page.locator('body').innerText(),/schema|No visible case|No matching case|invalid_arguments|not_found/i);
   const prompt=bad.endsWith('R209912-99')?'Service request R209912-99 was not found.':'Enter a valid service request number.';
   const canonical=bad.endsWith('R209912-99')?'#/not-found?case_id=R209912-99':'#/not-found';
   assert.equal(await page.locator('.not-found .notice').innerText(),prompt);
   assert.equal(new URL(page.url()).hash,canonical);
   if(bad==='request?request=%E0%A4%A'){
    await reload();await focused(page,mainTitle);
    assert.equal(await page.locator('.not-found .notice').innerText(),prompt);
    assert.equal(new URL(page.url()).hash,canonical);
    supplemental.push(await extra('malformed-request'));
   }
   await measureWidth(bad);
   review.invalidLinks.push([bad,new URL(page.url()).hash]);
   if(bad==='request?request=R209912-99')supplemental.push(await extra('unknown-request'));
   await click('Try again');await ready();await focused(page,'#lookup-number');
  }
  for(const [control,name] of [[page.getByRole('searchbox'),'Search'],[page.locator('#lookup-number'),'Search cases']]){
   await control.fill('   ');await click(name);await see('Enter a service request number.');
   assert.ok(await control.evaluate(n=>n===document.activeElement));
   await control.fill('a'.repeat(80));await click(name);await see('Service request '+'a'.repeat(80)+' was not found.');
   await measureWidth('long-'+name);
   if(name==='Search cases')supplemental.push(await extra('long-number'));
   await click('Try again');await ready();await focused(page,'#lookup-number');
  }
  const header=await page.getByRole('searchbox').evaluate(n=>{
   const s=getComputedStyle(n),c=document.createElement('canvas').getContext('2d');c.font=s.font;
   return {placeholder:n.placeholder,width:Math.floor(n.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)),text:Math.ceil(c.measureText(n.placeholder).width)};
  });
  assert.ok(header.width>header.text+12);review.header=header;
  for(const filter of ['problem=%3Cscript%3E','kind=Unknown&problem=Unknown&borough=Moon&status=Unknown','kind=Street+Condition&problem=Unknown']){
   await directRoute('lookup?'+filter,'lookup');
   await see('Showing 1–15 of 429');
   assert.equal(await page.getByRole('combobox',{name:'Problem',exact:true}).inputValue(),'');
   assert.doesNotMatch(page.url(),/Unknown|script|problem=/i);
  }
  await directRoute('lookup?offset=9999','lookup');await see('Showing 421–429 of 429');
  assert.match(page.url(),/offset=420$/);assert.equal(await page.locator('.results li').count(),9);
  assert.equal(await page.getByRole('button',{name:'Next cases'}).count(),0);
  await measureWidth('last-page');
  supplemental.push(await extra('last-page'));
  await reload();await see('Showing 421–429 of 429');
  await click('Previous cases');await see('Showing 406–420 of 429');await focused(page,'#matches');
  await click('Next cases');await see('Showing 421–429 of 429');await focused(page,'#matches');
  await click('Clear filters');await see('Showing 1–15 of 429');
  await click('Next cases');await see('Showing 16–30 of 429');await focused(page,'#matches');
  const bronx=page.getByRole('button',{name:/^Bronx on map/});
  await bronx.focus();await page.keyboard.press('Enter');await ready();
  await page.locator('#map-0[aria-pressed=true]').waitFor();
  await focused(page,'#map-0');await page.keyboard.press('Tab');await focused(page,'#map-1');
  assert.equal(await page.getByRole('combobox',{name:'Borough'}).inputValue(),'BRONX');
  await click('Help');await ready();await focused(page,mainTitle);
  await click('Watches and activity');await ready();await focused(page,mainTitle);
  await see('No activity yet.');await click('Refresh');await see('Watches and activity refreshed.');
  await click('Look Up Service Requests');await ready();await focused(page,'#lookup-number');
  assert.deepEqual(stable(await snap(i)),untouched);

  // Reproduce the reviewed handoff using the public evaluation seed, not only C17.
  const previous='311-76669660', expected='R202611-13';
  await page.goto(new URL('/#/request?request='+previous,url).href);
  await see('Service request '+previous+' was not found.');
  assert.equal((await business(a,'read_case',{id:previous})).status,'not_found');
  assert.equal(accept(await business(a,'search_cases',{case_id:previous})).items.length,0);
  await page.goto(new URL('/#/request?request='+expected,url).href);
  await see('Service Request '+expected);await noCaseTab();
  const copied=await numberField.innerText();
  assert.equal(copied,expected);
  assert.equal(new URL(page.url()).hash,'#/request?request='+copied);
  assert.equal(await page.locator('#content').getByText(previous,{exact:false}).count(),0);
  const searched=accept(await business(a,'search_cases',{case_id:copied}));
  const record=accept(await business(a,'read_case',{id:copied})).item;
  assert.deepEqual(searched.items.map(x=>x.case_id),[copied]);
  assert.equal(record.case_id,copied);assert.equal(record.status,'closed');
  await page.locator('.trail').getByRole('link',{name:'Service Requests',exact:true}).click();await ready();
  await page.getByRole('searchbox').fill(previous);await click('Search');await ready();
  assert.equal(await page.getByRole('searchbox').inputValue(),'');
  await see('Service request '+previous+' was not found.');
  await page.getByRole('searchbox').fill(copied.toLowerCase());await click('Search');await ready();
  assert.equal(await page.locator('.results li').count(),1);
  await focused(page,'#matches');
  await click('Open '+copied);await see('Service Request '+copied);
  supplemental.push(await extra('request-number'));
  await click('Subscribe');await ready();await noCaseTab();
  await page.getByRole('checkbox',{name:'Reopened'}).check();
  await click('Preview watch');await ready();await noCaseTab();
  await requestCrumb.click();await see('Service Request '+copied);
  assert.deepEqual(await watches(),[]);
  await click('Subscribe');await page.getByRole('checkbox',{name:'Reopened'}).check();
  await click('Preview watch');await click('Confirm watch');await see('Watch saved.');
  let watched=await watches();
  assert.deepEqual(watched.map(x=>x.case_id),[copied]);
  await focused(page,mainTitle);
  assert.equal(await page.evaluate(()=>scrollY),0);
  await see('Department of Transportation');
  await measureWidth('saved');
  await click('Watches and activity');await ready();await see('No activity yet.');
  await focused(page,mainTitle);
  const activityRoute=page.url();
  const opening=page.getByRole('button',{name:'Open '+copied,exact:true});
  await opening.focus();
  const secondCase='R202611-15';
  const secondWatch=accept(await business(a,'save_watch',{id:secondCase,change_types:['resolved','reopened'],request_id:'other-client-watch',expected_version:(await snap(i)).version}),'committed').watch;
  assert.equal(secondWatch.case_id,secondCase);

  accept(await apply(i,{event_id:'request-number-reopen',at:'2026-11-28T17:01:00Z',
   operation:'civic311.case_status_changed',payload:{case_id:copied,previous_status:'closed',new_status:'open'}}),'committed');
  // No input, reload or navigation: a visible dashboard sees both external changes.
  await see('The case was reopened.');await see('Open '+secondCase);
  assert.equal(page.url(),activityRoute);
  assert.ok(await opening.evaluate(n=>document.activeElement===n));
  assert.equal(await page.locator('.watches li').filter({hasText:secondCase}).locator('span').innerText(),'Agency closure, Reopened');
  await measureWidth('live-activity');
  review.live={urlUnchanged:true,focused:await opening.textContent(),watches:await page.locator('.watches button').allTextContents(),
   activity:await page.locator('.reminder h4').allTextContents()};
  await page.getByRole('searchbox').fill('R2026');
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await click('Refresh');await see('Watches and activity refreshed.');
  assert.equal(await page.getByRole('searchbox').inputValue(),'R2026');await page.getByRole('searchbox').clear();

  await see(copied+' · Reopened');
  const changes=await activity();
  assert.deepEqual(changes.map(x=>[x.case_id,x.change_type]),[[copied,'reopened']]);
  assert.equal(accept(await business(a,'read_case',{id:copied})).item.status,'open');
  supplemental.push(await extra('request-activity'));
  watched=await watches();
  await click('Open '+copied);await click('Remove watch');await ready();await noCaseTab();
  await see('Remove watch for '+copied+'?');supplemental.push(await extra('remove-breadcrumb'));
  await requestCrumb.click();await see('Service Request '+copied);
  assert.deepEqual(await watches(),watched);
  const handoff={page:copied,search_cases:searched.items[0].case_id,read_case:record.case_id,
   list_watches:watched[0].case_id,list_activity:changes[0].case_id,event:changes[0].change_type};

  // Tab B previews an edit; tab A removes it. Recover in B without any implicit write.
  const otherTab=await context.newPage();
  otherTab.on('pageerror',e=>errors.push(e.message));
  otherTab.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  otherTab.on('requestfailed',r=>errors.push(r.method()+' '+new URL(r.url()).pathname+' '+r.failure()?.errorText));
  const otherClick=name=>otherTab.getByRole('button',{name,exact:true}).click();
  const otherSee=text=>otherTab.getByText(text,{exact:false}).first().waitFor();
  const staleNotice='This watch changed in another window. Review it again.';
  const otherChecks=()=>otherTab.locator('input[type=checkbox]:checked').evaluateAll(els=>els.map(n=>n.value));
  const otherExpected=()=>otherTab.evaluate(()=>history.state.expected);
  const otherEvidence=async name=>{
   const filename='supplement-'+name+'.png';
   await otherTab.screenshot({path:path.join(output,filename),fullPage:true});supplemental.push(filename);
  };
  const requests=[];
  otherTab.on('request',r=>{if(new URL(r.url()).pathname==='/api/call')requests.push(r.postDataJSON().name)});
  await directRoute('watch?request='+copied,'watch',otherTab);
  assert.equal(await otherTab.getByRole('button',{name:'Cancel',exact:true}).count(),1);
  assert.equal(await otherTab.getByRole('button',{name:'Discard preview'}).count(),0);
  await otherClick('Cancel');await otherSee('Nothing saved.');
  assert.deepEqual(await watches(),watched);
  await directRoute('watch?request='+copied,'watch',otherTab);
  await otherTab.getByRole('checkbox',{name:'Agency closure'}).check();
  await otherTab.getByRole('checkbox',{name:'Reopened'}).check();
  const originalVersion=await otherExpected();
  const desired=['resolved','reopened'];
  assert.deepEqual(await otherChecks(),desired);
  await otherClick('Preview watch');await otherSee('Review watch for '+copied);
  assert.deepEqual(await otherTab.locator('.form-panel li').allTextContents(),['Agency closure','Reopened']);
  await click('Remove watch');await click('Confirm removal');await see('Watch removed.');
  const afterRemoval=stable(await snap(i));
  const beforeReject=requests.length;
  await otherClick('Confirm watch');await otherSee(staleNotice);
  await focused(otherTab,mainTitle);assert.deepEqual(await otherChecks(),desired);
  assert.deepEqual(stable(await snap(i)),afterRemoval);
  assert.deepEqual(await otherExpected(),afterRemoval[0]);assert.notDeepEqual(afterRemoval[0],originalVersion);
  assert.equal(requests.slice(beforeReject).filter(n=>n==='civic311.save_watch').length,1);
  assert.ok(requests.slice(beforeReject).includes('civic311.list_watches'));
  assert.doesNotMatch(await otherTab.locator('body').innerText(),/stale|version|schema/i);
  await measureWidth('stale-recovery',otherTab);
  await otherEvidence('cross-tab-recovery');
  review.conflicts.push({operation:'save_watch',before:originalVersion,after:afterRemoval[0],checked:await otherChecks(),unmodified:true});
  await otherTab.reload();await otherSee('Watch settings for '+copied);assert.deepEqual(await otherChecks(),desired);
  assert.deepEqual(await otherExpected(),afterRemoval[0]);
  await otherClick('Preview watch');await otherSee('Review watch for '+copied);
  await otherClick('Back to watch settings');await otherSee('Watch settings for '+copied);
  await otherClick('Preview watch');await otherSee('Review watch for '+copied);
  assert.deepEqual(stable(await snap(i)),afterRemoval);

  // Lose just the first reply after Core commits. The retry must retain its entire
  // envelope, return a duplicate receipt and leave data, version and receipts intact.
  const lostReply=async(operation,caption,success)=>{
   const records=[];
   const intercept=async route=>{
    const body=route.request().postDataJSON();
    if(body.name!=='civic311.'+operation)return route.continue();
    const response=await route.fetch();
    const outcome=await response.json();
    records.push({body,outcome});
    if(records.length===1)return route.fulfill({status:200,contentType:'application/json',body:'{'});
    await route.fulfill({response});
   };
   await otherTab.route('**/api/call',intercept);
   try{
    await otherClick(caption);await otherSee('No confirmation received.');
    assert.equal(records[0].outcome.status,'committed');
    const committed=stable(await snap(i));
    await otherTab.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await otherClick(caption);await otherSee(success);
    assert.equal(records.length,2);assert.deepEqual(records[0].body,records[1].body);
    assert.equal(records[1].outcome.duplicate,true);
    assert.deepEqual(stable(await snap(i)),committed);
    review.retries.push({operation,version:committed[0],sameRequest:true,duplicate:true,extraWrites:0});
   }finally{await otherTab.unroute('**/api/call',intercept)}
  };
  await lostReply('save_watch','Confirm watch','Watch saved.');
  await focused(otherTab,mainTitle);
  await otherSee('Watching: Agency closure, Reopened');
  assert.deepEqual((await watches()).find(w=>w.case_id===copied).change_types,['reopened','resolved']);
  assert.equal((await watches()).filter(w=>w.case_id===copied).length,1);
  await otherEvidence('reconfirmed');
  await otherClick('Watches and activity');await otherSee('Acknowledge '+copied);
  // Make acknowledgement stale after the click, before it reaches Core.
  const staleAck=async route=>{
   if(route.request().postDataJSON().name==='civic311.ack_activity'){
    await advance(i,'2026-11-28T17:01:30Z','newer-before-ack');
   }
   await route.continue();
  };
  await otherTab.route('**/api/call',staleAck);
  await otherClick('Acknowledge '+copied);await otherSee('Activity was updated before this acknowledgement. Review it again.');
  await otherTab.unroute('**/api/call',staleAck);
  assert.equal((await activity())[0].acknowledged_at,null);
  review.conflicts.push({operation:'ack_activity',acknowledged:false});
  // Unlike watch mutations, the feed can reconcile an acknowledgement directly
  // via its authoritative activity read and need not issue a duplicate write.
  const ackRecords=[];
  const lostAck=async route=>{
   const body=route.request().postDataJSON();
   if(body.name!=='civic311.ack_activity')return route.continue();
   const response=await route.fetch(),outcome=await response.json();ackRecords.push({body,outcome});
   return route.fulfill({status:200,contentType:'application/json',body:'{'});
  };
  await otherTab.route('**/api/call',lostAck);
  await otherClick('Acknowledge '+copied);
  await otherSee('Activity acknowledged.');
  await otherSee('Acknowledged');
  assert.equal(await otherTab.getByText('No confirmation received.',{exact:false}).count(),0);
  assert.equal(ackRecords.length,1);assert.equal(ackRecords[0].outcome.status,'committed');
  const acknowledgedSnapshot=stable(await snap(i));
  await otherClick('Refresh');await otherSee('Watches and activity refreshed.');
  assert.deepEqual(stable(await snap(i)),acknowledgedSnapshot);
  await otherTab.unroute('**/api/call',lostAck);
  assert.ok((await activity())[0].acknowledged_at);
  await otherClick('Open '+copied);await otherClick('Remove watch');await otherSee('Remove watch for '+copied+'?');
  const originalRemoval=await otherExpected();
  await advance(i,'2026-11-28T17:02:00Z','other-client-clock');
  const afterAdvance=stable(await snap(i));
  await otherClick('Confirm removal');await otherSee('The account was updated. Review this confirmation and try again.');
  assert.deepEqual(stable(await snap(i)),afterAdvance);
  assert.deepEqual(await otherExpected(),afterAdvance[0]);
  review.conflicts.push({operation:'remove_watch',before:originalRemoval,after:afterAdvance[0],unmodified:true});
  await lostReply('remove_watch','Confirm removal','Watch removed.');
  assert.deepEqual((await watches()).map(w=>w.case_id),[secondCase]);
  assert.equal((await activity()).length,1);

  // A restored stale preview must return to settings before the current version can be used.
  await otherClick('Subscribe');await otherTab.getByRole('checkbox',{name:'Reopened'}).check();
  const startDraft=requests.length;
  const draftUrl=otherTab.url();
  await otherTab.getByRole('checkbox',{name:'Reopened'}).focus();
  await otherTab.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))});
  await otherTab.waitForTimeout(5200);
  assert.deepEqual(requests.slice(startDraft),[]);
  assert.equal(otherTab.url(),draftUrl);assert.deepEqual(await otherChecks(),['reopened']);
  await focused(otherTab,'input[value=reopened]');
  await otherClick('Preview watch');await otherSee('Review watch for '+copied);
  await advance(i,'2026-11-28T17:03:00Z','newer-version-before-reload');
  await otherTab.reload();await otherSee('Review watch for '+copied);
  assert.equal(await otherTab.getByText(staleNotice,{exact:true}).count(),0);
  const added=accept(await business(a,'save_watch',{id:copied,change_types:['resolved'],request_id:'target-watch-before-reload',expected_version:(await snap(i)).version}),'committed').watch;
  const newer=stable(await snap(i));
  await otherTab.reload();await otherSee(staleNotice);
  assert.match(otherTab.url(),/#\/watch\?/);assert.deepEqual(await otherExpected(),newer[0]);
  assert.equal(await otherTab.getByRole('button',{name:'Confirm watch'}).count(),0);
  assert.deepEqual(stable(await snap(i)),newer);
  accept(await business(a,'remove_watch',{id:added.watch_id,request_id:'target-watch-after-reload',expected_version:(await snap(i)).version}),'committed');
  await otherTab.close();

  // Render scenario updates without rewriting the underlying Core codes.
  const checkCase=async()=>accept(await business(a,'read_case',{id:secondCase})).item;
  const agencyField=page.locator('.fact').filter({has:page.getByText('Agency',{exact:true})}).locator('dd');
  review.agencies=[];
  review.feedback=[];
  assert.equal((await checkCase()).agency,'DOT');
  for(const [previous_agency,new_agency,display] of [
   ['DOT','DOHMH','Department of Health and Mental Hygiene'],['DOHMH','ZZZ999','Agency name unavailable']]){
   accept(await apply(i,{event_id:'agency-'+new_agency,at:'2026-11-28T17:0'+(4+review.agencies.length)+':00Z',
    operation:'civic311.case_agency_changed',payload:{case_id:secondCase,previous_agency,new_agency}}),'committed');
   if(!review.agencies.length)await directRoute('request?request='+secondCase,'request');else await reload();
   await see('Service Request '+secondCase);
   const core=await checkCase();
   assert.equal(core.agency,new_agency);
   assert.equal(await agencyField.innerText(),display);
   assert.ok(!(await page.locator('body').innerText()).includes(new_agency));
   review.agencies.push({case_id:secondCase,code:core.agency,display:await agencyField.innerText()});
   await measureWidth('agency-'+new_agency);supplemental.push(await extra('agency-'+new_agency));
   if(new_agency==='DOHMH'){
    for(const [update_code,sentence] of [['record_corrected','The agency corrected this record.'],['inspection_logged','The agency logged an inspection.']]){
     accept(await apply(i,{event_id:'feedback-'+update_code,at:'2026-11-28T17:04:'+ (review.feedback.length?'30':'15')+'Z',
      operation:'civic311.case_admin_updated',payload:{case_id:secondCase,update_code}}),'committed');
     await reload();const feedbackText=await page.locator('.agency-feedback p').innerText();
     assert.equal(feedbackText,sentence);assert.equal((await checkCase()).admin_update_code,update_code);
     review.feedback.push({case_id:secondCase,code:update_code,display:feedbackText});
     await measureWidth(update_code);supplemental.push(await extra(update_code));
    }
   }
  }
  assert.equal((await activity()).length,1);assert.deepEqual((await watches()).map(w=>w.case_id),[secondCase]);


  // Exact reviewer repro: the real January case is still closed at its
  // January timestamp after the capture and unrelated writes do not block navigation.
  await advance(i,'2026-12-05T12:00:00Z','review-last-updated');
  const historic='R202501-01';
  await directRoute('request?request='+historic,'request');
  const stamp=await page.locator('.fact').filter({has:page.getByText('Last updated',{exact:true})}).locator('dd').innerText();
  assert.match(stamp,/Jan 3, 2025, 9:30 AM/);
  const coreRead=accept(await business(a,'read_case',{id:historic})).item;
  assert.equal(coreRead.last_updated_at,'2025-01-03T09:30:00.000-05:00');
  assert.deepEqual(accept(await business(a,'search_cases',{case_id:historic})).items,[coreRead]);
  const historicShot=await extra('january-closure-after-capture');
  supplemental.push(historicShot);
  const exactOther='R202611-12';
  accept(await business(a,'save_watch',{id:exactOther,change_types:['resolved','admin_update'],request_id:'review-unrelated-watch',expected_version:(await snap(i)).version}),'committed');
  const noWarning=async()=>assert.equal(await page.getByText(staleNotice,{exact:true}).count(),0);
  await click('Subscribe');await see('Watch settings for '+historic);await noWarning();
  await page.getByRole('checkbox',{name:'Agency closure'}).check();
  await click('Preview watch');await click('Confirm watch');await see('Watch saved.');
  await advance(i,'2026-12-05T12:01:00Z','review-clock-before-edit');
  await click('Edit watch');await see('Watch settings for '+historic);await noWarning();
  await click('Cancel');
  await advance(i,'2026-12-05T12:02:00Z','review-clock-before-remove');
  await click('Remove watch');await see('Remove watch for '+historic+'?');await noWarning();
  await click('Keep watch');await see('Service Request '+historic);
  review.latest={case_id:historic,last_updated_at:coreRead.last_updated_at,display:stamp,search_matches_read:true,subscribe_after_unrelated_save:true,edit_after_clock:true,remove_after_clock:true};

  accept(await apply(i,{event_id:'review-activity-inspection',at:'2026-12-05T12:03:00Z',operation:'civic311.case_admin_updated',payload:{case_id:exactOther,update_code:'inspection_logged'}}),'committed');
  await directRoute('activity','activity');
  await see('The agency updated the request.');
  const admin=page.locator('.reminder').filter({hasText:exactOther});
  const fromCore=(await activity()).find(x=>x.case_id===exactOther&&x.change_type==='admin_update');
  assert.equal(await admin.locator('p').first().innerText(),fromCore.message);
  assert.doesNotMatch(await admin.innerText(),/sandbox/i);
  review.activityMessages={closure_caveat:true,admin_gui_matches_core:true};
  await shot('matching-activity-copy');

  // A separate, genuine read-only Web Host must refuse bookmarked write pages.
  const ro=await f.make('infra','readonly','scenario');
  await load(ro,observed);
  const unchanged=stable(await snap(ro));
  readOnlyHost=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run','readonly','--profile','scenario','--state-dir',f.state,'--registry',f.staged.registry]);
  const readOnlyUrl=new URL(await urlFrom(readOnlyHost));
  readOnlyUrl.hash+='&route='+encodeURIComponent('/watch?request=C17');
  await page.goto(readOnlyUrl.href);await ready();
  await see("You can't change this watch right now.");
  assert.doesNotMatch(await page.locator('body').innerText(),/access policy/i);
  await noCaseTab();supplemental.push(await extra('read-only-watch'));
  for(const route of ['preview?request=C17&changes=resolved','remove?request=C17']){
   await page.goto(new URL('/#/'+route,readOnlyUrl).href);
   await page.locator('#app[data-route="'+route.split('?')[0]+'"][data-ready=true]').waitFor();
   await see("You can't change this watch right now.");
   await noCaseTab();
   assert.equal(await page.getByRole('button',{name:/^Confirm/}).count(),0);
  }
  await requestCrumb.click();await see('Service Request C17');
  assert.equal(await page.getByRole('button',{name:'Subscribe',exact:true}).count(),0);
  assert.deepEqual(stable(await snap(ro)),unchanged);
  assert.deepEqual(errors,[]);review.errors=errors;
  fs.writeFileSync(path.join(output,'browser.json'),JSON.stringify({status:'passed',chromium:browser.version(),viewport,captures,supplemental,handoff,review,
   verified:['invalid requests and retired aliases; 80-character strings; no hidden URL filters; last page bounds and range; active keyboard focus','cross-tab removal during watch preview, reload and explicit re-confirmation; stale removal and stale preview on reload','truncated reply after commit for save, acknowledge and remove; identical retry with one mutation per operation','open dashboard reflects an external watch and an Infra reopen without navigation; a draft retains focus and makes no idle reads','shared request ID in evaluation lookup, detail, watch, removal and activity; retired numeric lookup rejected in URL, both input forms and MCP','no Case header item; preview and removal breadcrumbs leave the watch unchanged','read-only scenario Web Host deep link shows plain wording and no write controls; no state change','borough map click and keyboard filter with matching Core results, number help and a request ID copied verbatim from the GUI into Agent MCP, date and problem filters, and not found','unknown and time rollback','discard no-op','persisted save','stale preview','nonmatching agency event','closure with exact replay','acknowledgement and persistence','edit and removal','reset','evaluation pagination and derived/recorded status','read-only matched closed Cave-in detail and reload, independent Core category/detail/state and zero changes to watch/activity','Agency Feedback code confirmed with Admin event via Infra and independent Agent readback','no JS errors, console errors or failed requests','lookup filter, pagination, request, watch, preview, removal and activity links survive reload; browser back/forward restores filters and read-only preview']},null,2));
  if(measure)fs.writeFileSync(path.join(output,'candidate-facts.json'),JSON.stringify(facts,null,2)+'\n');
  console.log('PASS: Chromium + independent public Core Agent/Infra checks. Evidence:',output);
 }finally{await browser?.close();host?.kill();readOnlyHost?.kill();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
