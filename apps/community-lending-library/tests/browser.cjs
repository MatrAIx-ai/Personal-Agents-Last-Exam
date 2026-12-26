'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE||'playwright');
const root=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime'), APP='community-lending-library';
const {prepare}=require(path.join(root,'prepare.cjs')),{start}=require(path.join(root,'web/server.cjs')),{Client}=require(path.join(root,'client.cjs'));
const {build}=require('../fixtures/scenarios.cjs');
const screenDir=process.env.PALE_LENDING_SCREEN_DIR;
const {datasetFor}=require('../data/provenance.cjs');
const facts=require('../data/indy-public-facts.json').rows;
const when=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'}).format(new Date(t))+' (Shanghai time)';

async function main(){
 const p=prepare(path.resolve(__dirname,'..')),stateDir=p.root+'/visual',hosts=[],clients=[];
 let browser;
 const markers=[], layout={};
 const layoutSource=process.env.PALE_LAYOUT_JS?fs.readFileSync(process.env.PALE_LAYOUT_JS,'utf8'):null;
 const layoutDir=process.env.PALE_LENDING_LAYOUT_DIR;
 try{
  browser=await chromium.launch({chromiumSandbox:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  console.log('Browser '+browser.version()+' · Node '+process.version+' · viewport 1280 × 850');
  async function boot(run,preset,member){
   const infra=new Client(APP,'infra',run,stateDir,run+'-infra',{registry:p.registry,initialProfile:'sandbox'});
   const agent=new Client(APP,'agent',run,stateDir,run+'-agent',{registry:p.registry});clients.push(infra,agent);
   await Promise.all([infra.initialize(),agent.initialize()]);
   const data=()=>infra.call('env.snapshot');
   const before=await data();assert.equal(before.status,'ok');
   const d=preset==='evaluation'?require('../data/evaluation-v1.json'):null;
   const prefix=preset.startsWith('prefix:')?JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'../data/generate.cjs'),'--until',preset.slice(7),'--profile'])):null;
   const {profile,...seed}=prefix|| (d?{data:structuredClone(d),binding:structuredClone(require('../data/evaluation-binding-v1.json')),virtual_now:d.materialized_at}:build(preset));
   if(member){seed.data.member_id=member;seed.binding.accounts[0].owner_person_id=member;}
   const loaded=await infra.call('env.load_seed',{...seed,bundle:{...before.snapshot.resources.bundle,dataset:d||prefix?datasetFor(seed.data):datasetFor(seed.data,before.snapshot.resources.bundle.dataset)},expected_version:before.version,request_id:run+'-seed'});
   assert.equal(loaded.status,'ready',JSON.stringify(loaded));
   const host=await start({app:APP,registry:p.registry,run,stateDir,profile:'sandbox'});hosts.push(host);
   const page=await browser.newPage({viewport:{width:1280,height:850}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(new URL(r.url()).origin!==host.url)errors.push('Unexpected asset or external request');});
   page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
   const press=label=>page.getByRole('button',{name:label,exact:true}).click();
   const text=str=>page.getByText(str,{exact:false}).first().waitFor({state:'visible'});
   const apply=async(id,operation,payload)=>{
    const d=await data();
    const r=await infra.call('env.apply_event',{expected_version:d.version,event:{event_id:id,at:d.snapshot.virtual_now,operation:APP+'.'+operation,payload}});
    assert.equal(r.status,'committed',JSON.stringify(r));return r;
   };
   const screen=async(id,expected)=>{
    const name=id+'.png',s=await data();
    if(screenDir||layoutDir){
     await page.evaluate('document.fonts.ready');
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
     await page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    }
    const measure={'30-evaluation-catalog':'catalog-browse','02-item':'item-availability'}[id];
    if(measure&&layoutDir&&layoutSource){
      fs.mkdirSync(layoutDir,{recursive:true});await page.evaluate('document.fonts.ready');
      const f=await page.evaluate('('+layoutSource+')()'), shot='candidate-'+measure+'.jpg';
      await page.screenshot({path:path.join(layoutDir,shot),type:'jpeg',quality:70,fullPage:true,clip:{x:0,y:0,width:f.viewport,height:Math.min(2400,f.scroll_h)}});
      layout[measure]={...f,url:'http://127.0.0.1/'+new URL(page.url()).hash,shot};
    }
    if(screenDir){fs.mkdirSync(screenDir,{recursive:true});await page.screenshot({path:path.join(screenDir,name),fullPage:false});}
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:fictional|simulated|demonstration)\b|Lending state loaded|real handovers|[Cc]ustody is unchanged|[Ii]nvalidate this request|no custody change/i);
    const d=s.snapshot.data, heading=await page.getByRole('heading',{level:2}).innerText(), status=await page.locator('#status').innerText();
    const alerts=(await page.getByRole('alert').allTextContents()).filter(Boolean);
    const visible=(await page.locator('article h3').allTextContents()).slice(0,3).join(', ');
    const observed=[heading,status,visible,alerts.join('; '), 'Core: '+d.holds.filter(h=>h.status==='open').length+' open holds, '+d.loans.filter(l=>!l.returned_at).length+' active loans, '+d.attempts.filter(r=>r.status==='pending').length+' pending desk requests and '+d.queue.length+' queue entries'].filter(Boolean).join(' | ');
    markers.push({shot:name,run,expected,observed,version:s.version,virtual_now:s.snapshot.virtual_now});
   };
   await page.goto(host.accessUrl);try {await text('Search the cooperative catalog');} catch (error) {console.error(JSON.stringify({status:await page.locator('body').innerText(),errors}));throw error;}
   return {agent,page,press,text,data,screen,apply,errors,host};
  }
  // A typed (not yet submitted) catalog query must be applied when a filter/sort redraws the view.
  const draft=await boot('lending-review-draft-search','evaluation');
  const draftBefore=await draft.data();
  const puzzle=(await draft.agent.call(APP+'.search_items',{query:'puzzle'})).items;
  assert.ok(puzzle.length>1&&puzzle.some(i=>i.available>0),'test seed has meaningful puzzle matches');
  const draftCases=[
   ['available-only',async()=>draft.page.getByRole('checkbox',{name:'Available now only'}).check(),xs=>xs.filter(i=>i.available>0),'available','name'],
   ['availability',async()=>draft.page.getByLabel('Availability',{exact:true}).selectOption('available'),xs=>xs.filter(i=>i.available>0),'available','name'],
   ['sort',async()=>draft.page.getByLabel('Sort results').selectOption('reverse'),xs=>xs,'all','reverse'],
   ['availability-none',async()=>draft.page.getByLabel('Availability',{exact:true}).selectOption('unavailable'),xs=>xs.filter(i=>i.available===0),'unavailable','name'],
   ['category',async()=>draft.page.getByRole('button',{name:/^STEAM Kits · /}).click(),xs=>xs.filter(i=>i.category==='STEAM Kits'),'all','name','STEAM Kits'],
   ['per-page',async()=>draft.page.getByLabel('Results per page').selectOption('24'),xs=>xs,'all','name','all','24']
  ];
  const draftFailures=[];
  for(const width of [1280,390]){
   await draft.page.setViewportSize({width,height:width===1280?850:844});
   for(const [name,operate,filter,availability,sorting,category='all',per='12'] of draftCases){
    await draft.page.goto(draft.host.accessUrl);
    await draft.text('Search the cooperative catalog');
    const box=draft.page.getByRole('searchbox',{name:'Search catalog'});
    assert.equal(await box.inputValue(),'');
    await box.fill('puzzle');
    assert.equal(new URLSearchParams(new URL(draft.page.url()).hash.slice(1)).get('q'),null,'query has not been submitted');
    await operate();
    await draft.text('Search the cooperative catalog');
    const expected=filter(puzzle).map(i=>i.name).sort((a,b)=>sorting==='reverse'?b.localeCompare(a):a.localeCompare(b));
    try{
     assert.equal(await box.inputValue(),'puzzle','typed search text');
     const route=new URLSearchParams(new URL(draft.page.url()).hash.slice(1));
     assert.equal(route.get('q'),'puzzle','applied search route');
     assert.equal(route.get('availability')||'all',availability);
     assert.equal(route.get('sort')||'name',sorting);
     assert.equal(route.get('category')||'all',category);
     assert.equal(route.get('per')||'12',per);
     assert.deepEqual(await draft.page.locator('.item-grid .record h3').allTextContents(),expected,'exact Core-derived result names/order');
     assert.equal(await draft.page.getByText('No matching items.',{exact:true}).count(),expected.length?0:1);
     assert.equal(await draft.page.getByLabel('Availability',{exact:true}).inputValue(),availability);
     assert.equal(await draft.page.getByRole('checkbox',{name:'Available now only'}).isChecked(),availability==='available');
     console.log('PASS: unsubmitted puzzle query + '+name+' at '+width+'px ('+expected.length+' exact results)');
     await draft.screen('draft-'+width+'-'+name,'Unsubmitted puzzle query applied together with '+name+'; exact Core-derived matches at '+width+'px.');
    }catch(error){draftFailures.push(width+'px '+name+': '+error.message);}
   }
  }
  const draftAfter=await draft.data();
  assert.deepEqual(draftAfter.snapshot.data,draftBefore.snapshot.data);
  assert.deepEqual(draftAfter.version,draftBefore.version);
  assert.deepEqual(draft.errors,[]);
  assert.deepEqual(draftFailures,[],'Unsubmitted catalog query regression');
  if(process.env.PALE_LENDING_DRAFT_ONLY==='1'){
   if(screenDir)fs.writeFileSync(path.join(screenDir,'steps.json'),JSON.stringify(markers,null,2)+'\n');
   return;
  }
  const {agent,page,press,text,data,screen,apply,errors,host}=await boot('lending-review-normal','happy-cycle');
  const read=(name,args={})=>agent.call(APP+'.'+name,args);
  const desk=(operation,attempt,outcome,id)=>apply(id,'desk_outcome',{operation,attempt,outcome,member_id:'M1',copy_id:'C4'});
  const noChange=async before=>{const after=await data();assert.deepEqual(after.snapshot.data,before.snapshot.data);assert.deepEqual(after.version,before.version);};
  assert.equal(await page.locator('.attachment-grid .record').count(),8);
  await text('Signed in as Mei Lin');
  assert.equal(await page.getByRole('button',{name:'Item',exact:true}).count(),0);
  assert.equal(await page.locator('.item-grid .photo-credit').count(),8);
  assert.equal(await page.locator('article img').count(),8);
  await press('List view');await page.locator('.item-grid.is-list').waitFor();
  await press('Grid view'); await page.locator('.item-grid:not(.is-list)').waitFor();
  const opening=()=>page.locator('.item-grid button').allTextContents();
  const normal=await opening();assert.deepEqual(normal,normal.slice().sort((a,b)=>a.localeCompare(b)));
  await page.getByLabel('Sort results').selectOption('reverse');
  await page.locator('.item-grid button').first().filter({hasText:normal.at(-1)}).waitFor();
  assert.deepEqual(await opening(),normal.slice().reverse());
  await page.getByLabel('Sort results').selectOption('name');
  await page.locator('.item-grid button').first().filter({hasText:normal[0]}).waitFor();


 await screen('01-catalog','8 named cards with available/maintenance summary.');
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('Laser Tape');
  await press('Search');await text('2-in-1 Laser Tape Measure');
  assert.equal(await page.locator('.attachment-grid .record').count(),1);
  await press('Open 2-in-1 Laser Tape Measure');await text('Copy 1');
  const itemUrl=page.url();assert.ok(itemUrl.includes('#view=item&item=I1')&&!itemUrl.includes('access='));
  await page.goBack();await text('Search the cooperative catalog');assert.equal(await page.getByRole('searchbox').inputValue(),'Laser Tape');await press('List view');await page.locator('.item-grid.is-list').waitFor();
  await page.goBack();await text('Search the cooperative catalog');await page.goForward();await page.locator('.item-grid.is-list').waitFor();
  await page.goto(itemUrl);await text('Copy 1');
  await page.reload();await text('Copy 1');
  const visitor=await browser.newPage();
  try{await visitor.goto(itemUrl);await visitor.getByRole('status').getByText('Open the access link printed by the Host').waitFor();assert.equal(await visitor.getByText('2-in-1 Laser Tape Measure',{exact:true}).count(),0);
   const deepHash=new URL(itemUrl).hash.slice(1);await visitor.goto(host.accessUrl+'&'+deepHash);await visitor.getByRole('table',{name:'Monthly availability'}).waitFor();assert.equal(new URL(visitor.url()).hash,'#'+deepHash);
  }finally{await visitor.close();}

  const month=await page.locator('.availability-calendar strong').innerText();
  await press('Next month');const nextMonth=await page.locator('.availability-calendar strong').innerText();assert.notEqual(nextMonth,month);
  await page.reload();await page.getByText(nextMonth,{exact:true}).waitFor();
  await page.goBack();await page.getByText(month,{exact:true}).waitFor();
  await page.goForward();await page.getByText(nextMonth,{exact:true}).waitFor();
  await press('Previous month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  await press('Next month');await press('Current month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  assert.equal(await page.locator('.item-media img').getAttribute('src'),'/photos/i1.jpg');
  assert.equal(await page.locator('.item-media .item-summary p').innerText(),facts.I1.description);
  assert.equal(await page.getByText('Specification',{exact:true}).count(),0);assert.equal(await page.getByText('Accessories',{exact:true}).count(),0);
  await screen('02-item','Named item with availability badges and copy-specific hold controls.');
  await press('Preview hold for Copy 1');await text('Hold only 2-in-1 Laser Tape Measure');
  await screen('03-preview','One-day C1 preview, no write yet.');
  const baseline=await data();
  await press('Discard preview');await text('Preview discarded');await noChange(baseline);
  await screen('04-discard','No extra hold after discard; Core data/version unchanged.');
  await press('Preview hold for Copy 1');await press('Confirm hold');await text('Hold confirmed');
  assert.equal((await data()).snapshot.data.holds.length,2);
  await text('Your hold · expires');
  assert.equal(await page.getByText('Your hold · expires',{exact:false}).count(),1);
  await screen('05-hold-confirmed','Second live hold committed after confirmation; C1 held.');
  const cap=await data();
  await press('Preview hold for Copy 2');await press('Confirm hold');
  await page.getByRole('alert').filter({hasText:'At most two copies may be held or borrowed'}).waitFor();
  await noChange(cap);await screen('06-cap-denial','Third live copy denied inline; no custody/version change.');
  await press('Catalog');await page.getByRole('searchbox').fill('Magnifying');await press('Search');await press('Open Magnifying Glass with Light & Stand');await text('0 available');
  assert.equal(await page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.ok((await read('list_holds')).holds.some(h=>h.copy_id==='C4'&&h.status==='open'));
  await screen('06b-already-held','Member already holds C4; same unavailable item has no join waitlist control.');
  await press('Holds and queue');await text('Open holds');await text('Magnifying Glass with Light & Stand');
  await press('Cancel hold for Magnifying Glass with Light & Stand · Copy 2');
  await page.getByText('Cancel this hold.',{exact:true}).waitFor();
  await press('Discard preview');
  await screen('07-holds','Private rows show item names, friendly copy labels and library dates.');
  await page.reload();await text('Open holds');await text('2-in-1 Laser Tape Measure');assert.ok(page.url().includes('#view=holds'));
  await screen('08-reload','Confirmed hold survives page reload on the same Core run.');
  await press('Request checkout for Magnifying Glass with Light & Stand · Copy 2');await text('Checkout requested');await text('Checkout request pending.');await press('Cancel hold for Magnifying Glass with Light & Stand · Copy 2');await page.getByText('Cancel this hold and its pending checkout.',{exact:true}).waitFor();await press('Discard preview');assert.equal(await page.getByRole('button',{name:'Request checkout for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);await press('Activity and receipts');await text('Magnifying Glass with Light & Stand');await text('Checkout');
  assert.equal((await read('list_loans')).loans.length,0);
  await screen('09-pending-checkout','Notification pending with no Agent-visible loan before desk response.');
  const rejection=await data();
  await desk('checkout',2,'rejected','browser-checkout-rejection');
  const rejected=await data();
  assert.deepEqual(rejected.snapshot.data.holds,rejection.snapshot.data.holds);
  assert.deepEqual(rejected.snapshot.data.loans,rejection.snapshot.data.loans);
  await press('Refresh');await text('Desk rejected');
  await screen('10-desk-rejection','Rejected receipt shown with unchanged holds/loans; no implicit checkout.');
  await press('Holds and queue');await press('Request checkout for Magnifying Glass with Light & Stand · Copy 2');await text('Checkout requested');
  await desk('checkout',3,'accepted','browser-checkout');
  await press('Current loans');await text('Loan date');await text('On loan');
  const originalLoan=(await read('list_loans')).loans[0];assert.equal(originalLoan.id,'L2');
  await screen('11-loan','Accepted replacement opens one loan; independent Agent sees L2.');
  const noLoanActions=async()=>{
   assert.equal(await page.getByRole('button',{name:'Request return for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  };
  await press('Request return for Magnifying Glass with Light & Stand · Copy 2');await text('Return request pending');
  await noLoanActions();assert.equal((await read('list_loans')).loans[0].return_pending,true);
  await page.reload();await text('Return request pending');await noLoanActions();
  await press('Activity and receipts');
  await press('Cancel return request for Magnifying Glass with Light & Stand · Copy 2');
  const beforeKeep=await data();
  await press('Keep request');await noChange(beforeKeep);
  assert.equal((await read('list_loans')).loans[0].return_pending,true);
  await press('Cancel return request for Magnifying Glass with Light & Stand · Copy 2');await press('Confirm cancellation');await text('Request cancelled.');
  assert.equal((await read('list_loans')).loans[0].return_pending,false);
  await press('Current loans');await text('On loan');
  await press('Preview renewal for Magnifying Glass with Light & Stand · Copy 2');await text('Proposed due:');
  const preRenew=await data();
  assert.equal(preRenew.snapshot.data.loans.at(-1).renewed,false);
  await screen('12-renew-preview','Proposal to extend L2 without mutation.');
  await press('Confirm renewal');await text('Renewal confirmed');
  const renewed=(await data()).snapshot.data.loans.at(-1);
  assert.equal(renewed.renewed,true);assert.equal(Date.parse(renewed.due_at)-Date.parse(originalLoan.due_at),3*86400000);
  await screen('13-renew-confirmed','Core extended the due date by exactly three days; another renewal is not offered.');
  assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  await page.reload();await text('On loan');
  assert.equal(await page.getByRole('button',{name:'Preview renewal for Magnifying Glass with Light & Stand · Copy 2',exact:true}).count(),0);
  await press('Request return for Magnifying Glass with Light & Stand · Copy 2');await text('Return request pending');await noLoanActions();
  await page.reload();await text('Return request pending');await noLoanActions();
  const pendingReturn=(await read('list_loans')).loans[0];
  assert.equal(pendingReturn.returned_at,null);assert.equal(pendingReturn.return_pending,true);
  await screen('14-return-pending','Return is pending after reload; the loan stays open; there is no duplicate return or renewal control.');
  await desk('return',2,'accepted','browser-return');
  await press('Refresh');await text('Returned');
  assert.ok((await read('list_loans')).loans[0].returned_at);assert.equal((await read('list_loans')).loans[0].return_pending,false);
  await screen('15-returned','Refreshed view reflects independent desk acceptance; loan closed.');
  await press('Activity and receipts');await text('Checkout');await text('Return');assert.equal(await page.getByText(/browser-checkout|browser-return|Attempt [0-9]|Catalog ID/).count(),0);
  await screen('16-receipts','Named checkout/return desk receipts after independent events.');
  assert.deepEqual(errors,[]);
  const race=await boot('lending-review-stale','renewal-race');
  await race.press('Current loans');await race.text('Loan date');
  await race.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await race.text('Proposed due:');
  await race.screen('17-eligible-before-queue','Loan renewal eligible and only previewed.');
  const oldDue=(await race.data()).snapshot.data.loans.find(l=>l.id==='L1').due_at;
  const last=(await race.data()).snapshot.data.next_sequence;
  await race.apply('browser-stale-queue','queue_join',{member_id:'M3',item_id:'I2',sequence:last});
  const beforeStale=await race.data();
  await race.press('Confirm renewal');
  await race.page.getByRole('alert').filter({hasText:'State changed since this preview'}).waitFor();
  const afterStale=await race.data();
  assert.deepEqual(afterStale.snapshot.data,beforeStale.snapshot.data);
  assert.deepEqual(afterStale.version,beforeStale.version);
  await race.screen('18-stale-renewal','Inline stale message; old due date/version retained after attempted confirm.');
  await race.press('Refresh');await race.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await race.text('another member is waiting');
  assert.equal((await race.agent.call(APP+'.list_loans')).loans[0].due_at,oldDue);
  assert.equal(await race.page.getByRole('button',{name:'Confirm renewal',exact:true}).count(),0);
  await race.screen('19-fresh-renewal-blocked','Refreshed preview explains waitlist and offers no confirm.');
  assert.deepEqual(race.errors,[]);
  const late=await boot('lending-review-overdue','overdue-maintenance');
  await late.press('Current loans');await late.text('Overdue');
  await late.press('Preview renewal for Magnifying Glass with Light & Stand · Copy 1');await late.text('a loan is overdue');
  await late.screen('20-overdue-renewal','Overdue loan cannot renew; existing loan remains open.');
  await late.press('Catalog');
  const lateItem=late.page.locator('.item-grid .record').filter({hasText:'Magnifying Glass with Light & Stand'});
  await lateItem.getByText('Overdue since',{exact:false}).waitFor();
  await late.press('Open Magnifying Glass with Light & Stand');await late.text('You borrowed this copy · Overdue since');
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  const scoped=await late.agent.call(APP+'.get_item',{item_id:'I2'});
  assert.ok(scoped.copies.find(c=>c.id==='C3').your_due_at);
  assert.equal((await read('get_item',{item_id:'I2'})).copies.find(c=>c.id==='C3').your_due_at,undefined);
  await late.screen('20b-own-borrower','Member sees only their own due date and cannot join the queue for the item already borrowed.');
  await late.press('Catalog');await late.press('Open Knitting Needle Set');await late.text('Maintenance');
  assert.equal(await late.page.getByRole('button',{name:'Preview hold for Copy 1',exact:true}).count(),0);
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.equal((await late.agent.call(APP+'.get_item',{item_id:'I6'})).copies[0].status,'maintenance');
  await late.screen('21-maintenance','Maintenance badge and no hold action; Core agrees.');
  await late.press('Catalog');await late.press('Open 2-in-1 Laser Tape Measure');await late.press('Preview hold for Copy 1');
  const beforeLate=await late.data();await late.press('Confirm hold');
  await late.page.getByRole('alert').filter({hasText:'Return overdue copies first'}).waitFor();
  const afterLate=await late.data();assert.deepEqual(afterLate.snapshot.data,beforeLate.snapshot.data);assert.deepEqual(afterLate.version,beforeLate.version);
  await late.screen('22-overdue-hold','A new hold stays blocked while overdue; unchanged Core custody/version.');
  assert.deepEqual(late.errors,[]);
  const queue=await boot('lending-review-waitlist','happy-cycle','M3');
  await queue.page.getByRole('combobox',{name:'Availability'}).selectOption('unavailable');
  await queue.press('Search');await queue.text('Magnifying Glass with Light & Stand');
  assert.equal(await queue.page.getByRole('button',{name:'Open 2-in-1 Laser Tape Measure',exact:true}).count(),0);
  await queue.press('Open Magnifying Glass with Light & Stand');await queue.text('0 available');
  await queue.screen('23-unavailable-search','Filtered catalog locates an unavailable named item and offers waitlist.');
  await queue.press('Join waitlist');await queue.text('Your queue entry was recorded.');
  await queue.press('Holds and queue');await queue.text('Position 1 of 1');
  const q0=await queue.agent.call(APP+'.list_holds');assert.deepEqual(q0.queue,[{item_id:'I2',item_name:'Magnifying Glass with Light & Stand',position:1,length:1}]);
  await queue.screen('24-join-queue','Agent and GUI agree member’s private position 1 of 1; no other member names.');
  await queue.press('Leave waitlist for Magnifying Glass with Light & Stand');await queue.text('You left this item’s waitlist.');
  assert.deepEqual((await queue.agent.call(APP+'.list_holds')).queue,[]);
  assert.equal((await queue.data()).snapshot.data.queue_history[0].outcome,'left');
  await queue.screen('25-leave-queue','Waitlist cleared; independent Core retained the closed queue history row.');
  assert.deepEqual(queue.errors,[]);
  const evaluation=await boot('lending-review-evaluation','evaluation');
  assert.ok((await evaluation.agent.call(APP+'.search_items')).items.length>=30);
  const categoryButtons=evaluation.page.locator('.filter-panel button[aria-pressed]');
  const categories=await categoryButtons.allTextContents();
  const expectedCategories=new Map();
  for(const x of Object.values(require('../data/indy-public-facts.json').rows)){
   expectedCategories.set(x.source_category,(expectedCategories.get(x.source_category)||0)+1);
  }
  assert.deepEqual(categories,['All categories · 44',...[...expectedCategories.entries()].sort().map(([k,n])=>k+' · '+n)]);
  assert.equal(await evaluation.page.locator('.filter-panel .subcategory').count(),0);
  await evaluation.page.getByLabel('Results per page').selectOption('48');
  await evaluation.page.getByText('1–44 of 44 results',{exact:true}).waitFor();
  const cards=await evaluation.page.locator('.item-grid .record').evaluateAll(nodes=>nodes.map(n=>({
   name:n.querySelector('h3').innerText,summary:n.querySelector('.item-summary p').innerText,
   photo:n.querySelector('img').getAttribute('src'),credit:n.querySelector('.photo-credit').getAttribute('href')
  })));
  assert.equal(cards.length,44);
  assert.equal(new Set(cards.map(c=>c.name)).size,44);
  await evaluation.page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  for(const [id,fact] of Object.entries(facts)){
    const {item}=await evaluation.agent.call(APP+'.get_item',{item_id:id});
    assert.equal(item.name,fact.name);assert.equal(item.description,fact.description);
    assert.deepEqual(cards.find(c=>c.name===item.name),{name:item.name,summary:item.description,photo:'/photos/'+id.toLowerCase()+'.jpg',credit:'/credits.html#'+id},id);
  }
  console.log('PASS: all 44 catalog summaries match independent Core reads, with decoded local photos and corresponding credit links.');
  await evaluation.page.getByLabel('Results per page').selectOption('12');
  await evaluation.page.getByText('1–12 of 44 results',{exact:true}).waitFor();
  await evaluation.screen('30-evaluation-catalog','44 item summaries checked against Core, with representative photos; category sidebar, result count, paging and sorting.');
  const firstCategory=evaluation.page.locator('.filter-panel > div button').first();
  if(await firstCategory.count()){const name=(await firstCategory.innerText()).split(' · ')[0];await firstCategory.click();await evaluation.page.locator('.filter-panel button[aria-pressed="true"]').filter({hasText:name}).waitFor();assert.ok(await evaluation.page.locator('.item-grid .record').count()>0);}
  await evaluation.press('Current loans');await evaluation.text('On loan now');await evaluation.text('Returned loans');await evaluation.text('Loan date');
  assert.equal(await evaluation.page.getByRole('table').count(),2);
  const persisted=(await evaluation.agent.call(APP+'.list_loans')).loans;
  const newest=(a,b)=>Date.parse(b.checked_out_at)-Date.parse(a.checked_out_at);
  for(const [heading,rows] of [['On loan now',persisted.filter(l=>!l.returned_at)],['Returned loans',persisted.filter(l=>l.returned_at)]]){
   const section=evaluation.page.locator('section').filter({has:evaluation.page.getByRole('heading',{name:heading,exact:true})});
   const dates=await section.locator('tbody tr td:nth-child(2)').allTextContents();
   assert.deepEqual(dates,rows.sort(newest).map(l=>when(l.checked_out_at)));assert.ok(dates.length);
  }
  const fontSizes=await evaluation.page.locator('article button,article small[data-supporting-text]').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
  assert.ok(fontSizes.length>0&&fontSizes.every(f=>f>=12),JSON.stringify(fontSizes));
  await evaluation.screen('26-evaluation-loans','Separate active and returned sections, newest first, with checkout date and readable labels; actual generated seed matches separate Agent MCP.');
  await evaluation.page.setViewportSize({width:390,height:844});
  for(const [view,heading] of [['Current loans','On loan now'],['Activity and receipts','Past requests and receipts']]){
   await evaluation.press(view);await evaluation.text(heading);
   const measures=await evaluation.page.locator('.scroll-table').evaluateAll(nodes=>nodes.map(box=>{
    const table=box.querySelector('table'),cells=[...table.querySelectorAll('th,td,td *')];
    return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,
     width:box.clientWidth,scrollWidth:box.scrollWidth,
     overflow:getComputedStyle(box).overflowX,
     normal:cells.every(n=>getComputedStyle(n).overflowWrap==='normal'&&getComputedStyle(n).wordBreak==='normal')};
   }));
   assert.ok(measures.length>0&&measures.every(m=>m.viewport===390&&m.documentWidth===390&&m.scrollWidth>m.width&&m.scrollWidth>=620&&m.overflow==='auto'&&m.normal),
    view+' '+JSON.stringify(measures));
   await evaluation.screen(view==='Current loans'?'36-mobile-loans':'37-mobile-activity','390px: intact words and a horizontally scrollable table; no document overflow.');
  }
  await evaluation.page.setViewportSize({width:1280,height:850});
  assert.deepEqual(evaluation.errors,[]);
  // Reproduce the exact reported path on the full seed without advancing the clock.
  const repeat=await boot('lending-repeat-hold-cancel','evaluation');
  const initialRepeat=await repeat.data(), repeatedIds=[];
  const calls=[];
  repeat.page.on('request',r=>{if(r.url().endsWith('/api/call'))calls.push(r.postDataJSON()?.name);});
  for(const [view,ready] of [['Holds and queue','Open holds'],['Current loans','On loan now'],['Activity and receipts','Pending requests']]){
   const from=calls.length,started=performance.now();
   await repeat.press(view);await repeat.text(ready);
   const used=calls.slice(from), elapsed=Math.round(performance.now()-started);
   assert.equal(used.length,1,JSON.stringify(used));assert.ok(!used[0].endsWith('.get_item'));
   console.log('Cold view '+view+': '+elapsed+' ms, '+used[0]);
  }
  for(let round=0;round<2;round++){
   await repeat.press('Catalog');
   await repeat.page.getByRole('searchbox',{name:'Search catalog'}).fill('Handheld Microscope');
   await repeat.press('Search');await repeat.press('Open Handheld Microscope');
   await repeat.press('Preview hold for Copy 2');await repeat.press('Confirm hold');await repeat.text('Hold confirmed');
   const holds=()=>repeat.agent.call(APP+'.list_holds');
   const openCopy=(await holds()).holds.find(h=>h.copy_id==='C40'&&h.status==='open');assert.ok(openCopy);repeatedIds.push(openCopy.id);
   await repeat.press('Holds and queue');await repeat.press('Cancel hold for Handheld Microscope · Copy 2');
   await repeat.press('Confirm cancellation');await repeat.text('Hold cancelled.');
   assert.equal((await holds()).holds.find(h=>h.id===openCopy.id).status,'cancelled');
   const item=await repeat.agent.call(APP+'.get_item',{item_id:'I28'});
   assert.equal(item.copies.find(c=>c.id==='C40').status,'available');
  }
  assert.notEqual(...repeatedIds);
  const repeatedEnd=await repeat.data();assert.equal(repeatedEnd.snapshot.virtual_now,initialRepeat.snapshot.virtual_now);
  assert.equal(repeatedEnd.version.revision,initialRepeat.version.revision+4);
  assert.equal((await repeat.page.getByRole('alert').allTextContents()).some(Boolean),false);
  await repeat.screen('32-repeat-hold-cancel','Two same-copy holds cancelled at identical Core time, four writes and both records retained.');
  assert.deepEqual(repeat.errors,[]);
  console.log('PASS: repeated Handheld Microscope Copy 2 hold/cancel in Chromium with independent Core readback.');
  // An unrecognized server error must never reveal its raw diagnostic to the member.
  await repeat.press('Catalog');await repeat.press('Open Handheld Microscope');
  await repeat.press('Preview hold for Copy 2');
  const beforeInjected=await repeat.data();
  await repeat.page.route('**/api/call',route=>{
   const body=route.request().postDataJSON();
   return body.name===APP+'.confirm_hold'?route.fulfill({status:200,json:{status:'invalid_bundle',message:'Asset bundle validation failed: duplicate_records'}}):route.continue();
  });
  await repeat.press('Confirm hold');
  await repeat.page.getByRole('alert').filter({hasText:'We could not complete your request. Refresh and try again.'}).waitFor();
  assert.doesNotMatch(await repeat.page.locator('body').innerText(),/duplicate_records|Asset bundle validation failed/);
  assert.deepEqual((await repeat.data()).version,beforeInjected.version);


  const floor=await boot('lending-evaluation-2025','prefix:2025-09-10');
  assert.ok((await floor.agent.call(APP+'.search_items',{})).items.length>=30);
  await floor.screen('27-early-as-of-catalog','2025-09-10 as-of prefix opens the full catalog and a separate Agent reads expanded catalog.');
  const full=require('../data/evaluation-v1.json');
  const withHold=full.holds.find(h=>h.status==='open'&&full.holds.some(p=>p.member_id===h.member_id&&p.status!=='open'))?.member_id;
  assert.ok(withHold,'evaluation data has a member with open and historical holds');
  const holders=await boot('lending-evaluation-open-holds','evaluation',withHold);
  await holders.press('Holds and queue');await holders.text('Open holds');await holders.text('Past holds');
  const holdRows=(await holders.agent.call(APP+'.list_holds',{})).holds;
  const sections=label=>holders.page.locator('section').filter({has:holders.page.getByRole('heading',{name:label,exact:true})});
  for(const [label,isOpen] of [['Open holds',true],['Past holds',false]]){
   const section=sections(label), created=await section.getByText(/ · Created /).allTextContents();
   const expected=holdRows.filter(h=>(h.status==='open')===isOpen).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id.localeCompare(a.id,undefined,{numeric:true}));
   assert.deepEqual(created.map(x=>x.split(' · Created ')[1]),expected.map(h=>when(h.created_at)));
   if(isOpen)assert.ok(expected.length);assert.equal(await section.getByText(/^Expires /).count(),isOpen?expected.length:0);
  }
  assert.ok((await sections('Open holds').boundingBox()).y<(await sections('Past holds').boundingBox()).y);
  await holders.screen('28-evaluation-holds','Arun’s open hold above past holds: newest first, all creation dates, expiration only for the open hold.');
  const pendingAt=full.attempts.filter(r=>r.member_id==='M1'&&r.status==='accepted'&&r.operation==='return').at(-1).requested_at;
  const receipts=await boot('lending-evaluation-pending','prefix:'+pendingAt);
  await receipts.press('Activity and receipts');await receipts.text('Past requests and receipts');await receipts.text('Pending requests');
  const ownAttempts=(await receipts.agent.call(APP+'.list_activity',{})).attempts;
  for(const [label,pending] of [['Pending requests',true],['Past requests and receipts',false]]){
   const section=receipts.page.locator('section').filter({has:receipts.page.getByRole('heading',{name:label,exact:true})});
   const dates=await section.locator('tbody tr td:nth-child(3)').allTextContents();
   const expected=ownAttempts.filter(r=>(r.status==='pending')===pending).sort((a,b)=>Date.parse(b.requested_at)-Date.parse(a.requested_at)||b.id.localeCompare(a.id,undefined,{numeric:true}));
   assert.deepEqual(dates,expected.map(r=>when(r.requested_at)));assert.ok(dates.length);
  }
  await receipts.screen('29-evaluation-activity','Exact prefix between return request and desk decision: pending first, past receipts below, each newest first.');
  const textStyles=await receipts.page.locator('#status, article .row-top strong, article small[data-supporting-text]').evaluateAll(nodes=>nodes.map(n=>({size:parseFloat(getComputedStyle(n).fontSize),color:getComputedStyle(n).color})));
  for(const {size,color} of textStyles){assert.ok(size>=12);assert.ok(['rgb(68, 82, 104)','rgb(51, 68, 92)'].includes(color),color);}
  assert.deepEqual([...floor.errors,...holders.errors,...receipts.errors],[]);

  const march=await boot('lending-march-review','prefix:2025-03-01');
  await march.press('Current loans');await march.text('On loan now');
  const marchLoans=(await march.agent.call(APP+'.list_loans',{})).loans.filter(l=>!l.returned_at);
  assert.equal(marchLoans.length,1);
  assert.ok((await march.page.getByText(when(marchLoans[0].due_at),{exact:true}).count())>0);
  await march.screen('31-mar01-current-loan','2025-03-01 00:00 Asia/Shanghai: Mei Lin sees one current loan with its due date; independent Agent read agrees.');
  await march.press('Holds and queue');await march.text('Your queue positions');
  const marchQueue=(await march.agent.call(APP+'.list_holds',{})).queue;
  assert.equal(marchQueue.length,1);
  const queuePosition=march.page.getByText('Position '+marchQueue[0].position+' of '+marchQueue[0].length,{exact:true});
  const queueBox=await queuePosition.boundingBox(),pastBox=await march.page.getByRole('heading',{name:'Past holds',exact:true}).boundingBox();
  assert.ok(queueBox&&pastBox&&queueBox.y<pastBox.y&&queueBox.y+queueBox.height<850,'actionable queue above historical holds and in viewport');
  await march.screen('32-mar01-waitlist','Same historical clock and account: Mei Lin sees one live queue entry; independent Agent read agrees.');
  assert.deepEqual(march.errors,[]);
  if(screenDir)fs.writeFileSync(path.join(screenDir,'steps.json'),JSON.stringify(markers,null,2)+'\n');
  if(layoutDir&&layoutSource)fs.writeFileSync(path.join(layoutDir,'candidate.json'),JSON.stringify(layout,null,2)+'\n');
  console.log('PASS: '+markers.length+' ordered Chromium states; five views, same-route reload, back/forward, auth-scoped deep links and calendar history, hold/cap, desk rejection+retry, checkout/return, renewal/race, overdue/maintenance; separate Core/Agent readbacks and no JS errors.');
 }finally{
  await browser?.close();await Promise.allSettled(clients.map(c=>c.close()));await Promise.allSettled(hosts.map(h=>h.close()));p.cleanup();
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
