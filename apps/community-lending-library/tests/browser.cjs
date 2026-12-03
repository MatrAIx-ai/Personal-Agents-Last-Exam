'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE||'playwright');
const root=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime'), APP='community-lending-library';
const {prepare}=require(path.join(root,'prepare.cjs')),{start}=require(path.join(root,'web/server.cjs')),{Client}=require(path.join(root,'client.cjs'));
const {build}=require('../fixtures/scenarios.cjs');
const screenDir=process.env.PALE_LENDING_SCREEN_DIR;
const {datasetFor}=require('../data/provenance.cjs');
const photoCredits=require('../gui/photos/credits.json'), {createHash}=require('node:crypto');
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
    const measure={'30-evaluation-catalog':'catalog-browse','02-item':'item-availability'}[id];
    if(measure&&layoutDir&&layoutSource){
      fs.mkdirSync(layoutDir,{recursive:true});await page.evaluate('document.fonts.ready');
      const f=await page.evaluate('('+layoutSource+')()'), shot='candidate-'+measure+'.jpg';
      await page.screenshot({path:path.join(layoutDir,shot),type:'jpeg',quality:70,fullPage:true,clip:{x:0,y:0,width:f.viewport,height:Math.min(2400,f.scroll_h)}});
      layout[measure]={...f,url:'http://127.0.0.1/'+new URL(page.url()).hash,shot};
    }
    if(screenDir){fs.mkdirSync(screenDir,{recursive:true});await page.screenshot({path:path.join(screenDir,name),fullPage:false});}
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:fictional|simulated|demonstration)\b/i);
    const d=s.snapshot.data, heading=await page.getByRole('heading',{level:2}).innerText(), status=await page.locator('#status').innerText();
    const alerts=(await page.getByRole('alert').allTextContents()).filter(Boolean);
    const visible=(await page.locator('article h3').allTextContents()).slice(0,3).join(', ');
    const observed=[heading,status,visible,alerts.join('; '), 'Core: '+d.holds.filter(h=>h.status==='open').length+' open holds, '+d.loans.filter(l=>!l.returned_at).length+' active loans, '+d.attempts.filter(r=>r.status==='pending').length+' pending desk requests and '+d.queue.length+' queue entries'].filter(Boolean).join(' | ');
    markers.push({shot:name,run,expected,observed,version:s.version,virtual_now:s.snapshot.virtual_now});
   };
   await page.goto(host.accessUrl);try {await text('Search the cooperative catalog');} catch (error) {console.error(JSON.stringify({status:await page.locator('body').innerText(),errors}));throw error;}
   return {agent,page,press,text,data,screen,apply,errors,host};
  }
  const {agent,page,press,text,data,screen,apply,errors,host}=await boot('lending-review-normal','happy-cycle');
  const read=(name,args={})=>agent.call(APP+'.'+name,args);
  const desk=(operation,attempt,outcome,id)=>apply(id,'desk_outcome',{operation,attempt,outcome,member_id:'M1',copy_id:'C4'});
  const noChange=async before=>{const after=await data();assert.deepEqual(after.snapshot.data,before.snapshot.data);assert.deepEqual(after.version,before.version);};
  assert.equal(await page.locator('.attachment-grid .record').count(),8);
  await text('Signed in as Mei Lin');
  assert.equal(await page.getByRole('button',{name:'Item',exact:true}).count(),0);
  assert.equal(await page.locator('img.cover').count(),8);
  await page.evaluate(async()=>{const covers=[...document.querySelectorAll('img.cover')];await Promise.all(covers.map(i=>i.decode()));if(covers.some(i=>i.naturalWidth===0)||new Set(covers.map(i=>i.src)).size!==covers.length)throw Error('Missing or reused catalog photos');});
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
  await page.getByRole('searchbox',{name:'Search catalog'}).fill('Measuring');
  await press('Search');await text('Measuring tape');
  assert.equal(await page.locator('.attachment-grid .record').count(),1);
  await press('Open Measuring tape');await text('Copy 1');
  const itemUrl=page.url();assert.ok(itemUrl.includes('#view=item&item=I1')&&!itemUrl.includes('access='));
  await page.goBack();await text('Search the cooperative catalog');assert.equal(await page.getByRole('searchbox').inputValue(),'Measuring');await press('List view');await page.locator('.item-grid.is-list').waitFor();
  await page.goBack();await text('Search the cooperative catalog');await page.goForward();await page.locator('.item-grid.is-list').waitFor();
  await page.goto(itemUrl);await text('Copy 1');
  await page.reload();await text('Copy 1');
  const visitor=await browser.newPage();
  try{await visitor.goto(itemUrl);await visitor.getByRole('status').getByText('Open the access link printed by the Host').waitFor();assert.equal(await visitor.getByText('Measuring tape',{exact:true}).count(),0);
   const deepHash=new URL(itemUrl).hash.slice(1);await visitor.goto(host.accessUrl+'&'+deepHash);await visitor.getByText('Specification',{exact:true}).waitFor();assert.equal(new URL(visitor.url()).hash,'#'+deepHash);
  }finally{await visitor.close();}

  const month=await page.locator('.availability-calendar strong').innerText();
  await press('Next month');const nextMonth=await page.locator('.availability-calendar strong').innerText();assert.notEqual(nextMonth,month);
  await page.reload();await page.getByText(nextMonth,{exact:true}).waitFor();
  await page.goBack();await page.getByText(month,{exact:true}).waitFor();
  await page.goForward();await page.getByText(nextMonth,{exact:true}).waitFor();
  await press('Previous month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  await press('Next month');await press('Current month');assert.equal(await page.locator('.availability-calendar strong').innerText(),month);
  assert.equal(await page.getByRole('img',{name:'Measuring tape',exact:true}).count(),1);
  await text('Specification');
  await screen('02-item','Named item with availability badges and copy-specific hold controls.');
  await press('Preview hold for Copy 1');await text('Hold only Measuring tape');
  await screen('03-preview','One-day C1 preview, no write yet.');
  const baseline=await data();
  await press('Discard preview');await text('Preview discarded');await noChange(baseline);
  await screen('04-discard','No extra hold after discard; Core data/version unchanged.');
  await press('Preview hold for Copy 1');await press('Confirm hold');await text('Hold confirmed');
  assert.equal((await data()).snapshot.data.holds.length,2);
  await screen('05-hold-confirmed','Second live hold committed after confirmation; C1 held.');
  const cap=await data();
  await press('Preview hold for Copy 2');await press('Confirm hold');
  await page.getByRole('alert').filter({hasText:'At most two copies may be held or borrowed'}).waitFor();
  await noChange(cap);await screen('06-cap-denial','Third live copy denied inline; no custody/version change.');
  await press('Catalog');await page.getByRole('searchbox').fill('Magnifying');await press('Search');await press('Open Magnifying glass');await text('0 available');
  assert.equal(await page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.ok((await read('list_holds')).holds.some(h=>h.copy_id==='C4'&&h.status==='open'));
  await screen('06b-already-held','Member already holds C4; same unavailable item has no join waitlist control.');
  await press('Holds and queue');await text('Open holds');await text('Magnifying glass');
  await screen('07-holds','Private rows show item names, friendly copy labels and library dates.');
  await page.reload();await text('Open holds');await text('Measuring tape');assert.ok(page.url().includes('#view=holds'));
  await screen('08-reload','Confirmed hold survives page reload on the same Core run.');
  await press('Request checkout for Magnifying glass · Copy 2');await text('Checkout requested');await text('Checkout request pending.');assert.equal(await page.getByRole('button',{name:'Request checkout for Magnifying glass · Copy 2',exact:true}).count(),0);await press('Activity and receipts');await text('Magnifying glass');await text('Checkout');
  assert.equal((await read('list_loans')).loans.length,0);
  await screen('09-pending-checkout','Notification pending with no Agent-visible loan before desk response.');
  const rejection=await data();
  await desk('checkout',2,'rejected','browser-checkout-rejection');
  const rejected=await data();
  assert.deepEqual(rejected.snapshot.data.holds,rejection.snapshot.data.holds);
  assert.deepEqual(rejected.snapshot.data.loans,rejection.snapshot.data.loans);
  await press('Refresh');await text('Desk rejected');
  await screen('10-desk-rejection','Rejected receipt shown with unchanged holds/loans; no implicit checkout.');
  await press('Holds and queue');await press('Request checkout for Magnifying glass · Copy 2');await text('Checkout requested');
  await desk('checkout',3,'accepted','browser-checkout');
  await press('Current loans');await text('Loan date');await text('On loan');
  const originalLoan=(await read('list_loans')).loans[0];assert.equal(originalLoan.id,'L2');
  await screen('11-loan','Accepted replacement opens one loan; independent Agent sees L2.');
  await press('Preview renewal for Magnifying glass · Copy 2');await text('Proposed due:');
  const preRenew=await data();
  assert.equal(preRenew.snapshot.data.loans.at(-1).renewed,false);
  await screen('12-renew-preview','Proposal to extend L2 without mutation.');
  await press('Confirm renewal');await text('Renewal confirmed');
  const renewed=(await data()).snapshot.data.loans.at(-1);
  assert.equal(renewed.renewed,true);assert.equal(Date.parse(renewed.due_at)-Date.parse(originalLoan.due_at),3*86400000);
  await screen('13-renew-confirmed','Core extended due date by exactly three days.');
  await press('Request return for Magnifying glass · Copy 2');await text('Return requested');
  assert.equal((await read('list_loans')).loans[0].returned_at,null);
  await screen('14-return-pending','Return request did not close loan or release custody.');
  await desk('return',1,'accepted','browser-return');
  await press('Refresh');await text('Returned');
  assert.ok((await read('list_loans')).loans[0].returned_at);
  await screen('15-returned','Refreshed view reflects independent desk acceptance; loan closed.');
  await press('Activity and receipts');await text('Checkout');await text('Return');assert.equal(await page.getByText(/browser-checkout|browser-return|Attempt [0-9]|Catalog ID/).count(),0);
  await screen('16-receipts','Named checkout/return desk receipts after independent events.');
  assert.deepEqual(errors,[]);
  const race=await boot('lending-review-stale','renewal-race');
  await race.press('Current loans');await race.text('Loan date');
  await race.press('Preview renewal for Magnifying glass · Copy 1');await race.text('Proposed due:');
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
  await race.press('Refresh');await race.press('Preview renewal for Magnifying glass · Copy 1');await race.text('another member is waiting');
  assert.equal((await race.agent.call(APP+'.list_loans')).loans[0].due_at,oldDue);
  assert.equal(await race.page.getByRole('button',{name:'Confirm renewal',exact:true}).count(),0);
  await race.screen('19-fresh-renewal-blocked','Refreshed preview explains waitlist and offers no confirm.');
  assert.deepEqual(race.errors,[]);
  const late=await boot('lending-review-overdue','overdue-maintenance');
  await late.press('Current loans');await late.text('Overdue');
  await late.press('Preview renewal for Magnifying glass · Copy 1');await late.text('a loan is overdue');
  await late.screen('20-overdue-renewal','Overdue loan cannot renew; existing loan remains open.');
  await late.press('Catalog');await late.press('Open Magnifying glass');await late.text('You borrowed this copy · due');
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  const scoped=await late.agent.call(APP+'.get_item',{item_id:'I2'});
  assert.ok(scoped.copies.find(c=>c.id==='C3').your_due_at);
  assert.equal((await read('get_item',{item_id:'I2'})).copies.find(c=>c.id==='C3').your_due_at,undefined);
  await late.screen('20b-own-borrower','Member sees only their own due date and cannot join the queue for the item already borrowed.');
  await late.press('Catalog');await late.press('Open Knit guide');await late.text('Maintenance');
  assert.equal(await late.page.getByRole('button',{name:'Preview hold for Copy 1',exact:true}).count(),0);
  assert.equal(await late.page.getByRole('button',{name:'Join waitlist',exact:true}).count(),0);
  assert.equal((await late.agent.call(APP+'.get_item',{item_id:'I6'})).copies[0].status,'maintenance');
  await late.screen('21-maintenance','Maintenance badge and no hold action; Core agrees.');
  await late.press('Catalog');await late.press('Open Measuring tape');await late.press('Preview hold for Copy 1');
  const beforeLate=await late.data();await late.press('Confirm hold');
  await late.page.getByRole('alert').filter({hasText:'Return overdue copies first'}).waitFor();
  const afterLate=await late.data();assert.deepEqual(afterLate.snapshot.data,beforeLate.snapshot.data);assert.deepEqual(afterLate.version,beforeLate.version);
  await late.screen('22-overdue-hold','A new hold stays blocked while overdue; unchanged Core custody/version.');
  assert.deepEqual(late.errors,[]);
  const queue=await boot('lending-review-waitlist','happy-cycle','M3');
  await queue.page.getByRole('combobox',{name:'Availability'}).selectOption('unavailable');
  await queue.press('Search');await queue.text('Magnifying glass');
  assert.equal(await queue.page.getByRole('button',{name:'Open Measuring tape',exact:true}).count(),0);
  await queue.press('Open Magnifying glass');await queue.text('0 available');
  await queue.screen('23-unavailable-search','Filtered catalog locates an unavailable named item and offers waitlist.');
  await queue.press('Join waitlist');await queue.text('Your queue entry was recorded.');
  await queue.press('Holds and queue');await queue.text('Position 1 of 1');
  const q0=await queue.agent.call(APP+'.list_holds');assert.deepEqual(q0.queue,[{item_id:'I2',position:1,length:1}]);
  await queue.screen('24-join-queue','Agent and GUI agree member’s private position 1 of 1; no other member names.');
  await queue.press('Leave waitlist for Magnifying glass');await queue.text('You left this item’s waitlist.');
  assert.deepEqual((await queue.agent.call(APP+'.list_holds')).queue,[]);
  assert.equal((await queue.data()).snapshot.data.queue_history[0].outcome,'left');
  await queue.screen('25-leave-queue','Waitlist cleared; independent Core retained the closed queue history row.');
  assert.deepEqual(queue.errors,[]);
  const evaluation=await boot('lending-review-evaluation','evaluation');
  assert.ok((await evaluation.agent.call(APP+'.search_items')).items.length>=30);
  await evaluation.page.getByLabel('Results per page').selectOption('48');
  await evaluation.page.getByText('1–44 of 44 results',{exact:true}).waitFor();
  const renderedPhotos=await evaluation.page.locator('img.cover').evaluateAll(async covers=>{
    await Promise.all(covers.map(i=>i.decode()));
    return covers.map(i=>({name:i.alt,src:new URL(i.src).pathname,width:i.naturalWidth,height:i.naturalHeight}));
  });
  assert.equal(renderedPhotos.length,44);
  assert.equal(new Set(renderedPhotos.map(i=>i.src)).size,44);
  assert.ok(renderedPhotos.every(i=>i.width>0&&i.height>0&&/^\/photos\/i[0-9]+\.jpg$/.test(i.src)));
  for(const id of ['I6','I26','I29','I37']){
    const credit=photoCredits.find(r=>r.item_id===id), item=(await evaluation.agent.call(APP+'.get_item',{item_id:id})).item;
    const rendered=renderedPhotos.find(x=>x.src==='/'+credit.file);
    assert.equal(item.name,credit.catalog_title);
    assert.equal(rendered.name,item.name);
    const r=await evaluation.page.request.get(new URL(rendered.src,evaluation.page.url()).href);
    assert.equal(r.status(),200);
    assert.equal(createHash('sha256').update(await r.body()).digest('hex'),credit.sha256);
    console.log('Verified rendered photo bytes and independent Core item: '+id+' '+credit.sha256);
  }
  await evaluation.page.getByLabel('Results per page').selectOption('12');
  await evaluation.page.getByText('1–12 of 44 results',{exact:true}).waitFor();
  await evaluation.screen('30-evaluation-catalog','44 distinct real photographs decoded offline; category sidebar, result count, paging and sorting.');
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
  assert.deepEqual(evaluation.errors,[]);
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
