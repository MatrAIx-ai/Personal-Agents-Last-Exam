'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE||'playwright');
const rt=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(rt+'/prepare.cjs'),{start}=require(rt+'/web/server.cjs'),{Client}=require(rt+'/client.cjs');
const dir=path.resolve(__dirname,'..'),id='library';
const kind=process.env.PALE_SEED||'smoke';
assert(['history','smoke'].includes(kind));
const history=kind==='history';
const seedPath=history?'data/history-v1/generated/load-seed.json':'fixtures/minimal.json';
const seedBytes=fs.readFileSync(path.join(dir,seedPath)),seed=JSON.parse(seedBytes);
const library=history?'history-library':'group-1',owner=history?'reader-example':'b';
const existing=history?seed.data.records[0]:seed.records[0];
const collectionName=history?'Fieldwork protocols':'Reading';
const width=Number(process.env.PALE_WIDTH||1363),height=Number(process.env.PALE_HEIGHT||936);
const output=process.env.EVIDENCE_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
const p=prepare(dir), stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-cold-dec30-')),run='dec30-cold-start';
(async()=>{
 let browser,host,infra,agent;
 const log={seed:kind,seedPath,seedSha256:crypto.createHash('sha256').update(seedBytes).digest('hex'),driver:'Playwright real Chromium / separate public MCP clients',runtimeRevision:process.env.PALE_RUNTIME_COMMIT||'not supplied',baseRevision:process.env.PALE_APP_COMMIT||'not supplied',node:process.version,viewport:{width,height},trace:[]};
 try {
  host=await start({app:id,registry:p.registry,run,stateDir,profile:'scenario'});
  infra=new Client(id,'infra',run,stateDir,'cold-infra',{registry:p.registry});await infra.initialize();
  agent=new Client(id,'agent',run,stateDir,'cold-agent',{registry:p.registry});await agent.initialize();
  const snap=()=>infra.call('env.snapshot'),data=async()=>(await snap()).snapshot.data;
  if(history) {
   const res=await infra.call('env.load_seed',{...seed,expected_version:(await snap()).version,request_id:'exact-seed'});
   assert.equal(res.status,'ready',JSON.stringify(res));
  }
  let before=await data();
  assert.equal(before.records.length,history?72:2);
  assert.equal(before.collections.length,history?4:1);
  const read=async()=>{const r=await agent.call('library.search',{library_id:library});assert.equal(r.status,'ok');return r.records};
  const groups=async()=>{const r=await agent.call('library.list_collections',{library_id:library});assert.equal(r.status,'ok');return r.collections};
  const get=async record_id=>{const r=await agent.call('library.get',{library_id:library,id:record_id});assert.equal(r.status,'ok');return r};
  const visibleBefore=await read(),groupsBefore=await groups();
  assert.equal(visibleBefore.length,history?72:1);
  assert.equal(groupsBefore.length,history?4:1);
  assert.deepEqual((await agent.call('library.list_libraries',{})).libraries,[{id:library,role:history?'editor':'viewer'}]);
  browser=await chromium.launch({chromiumSandbox:process.env.CHROMIUM_SANDBOX!=='0',...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  log.browser=browser.version(); log.chromiumSandbox=process.env.CHROMIUM_SANDBOX!=='0';
  const page=await browser.newPage({viewport:{width,height}});
  page.setDefaultTimeout(9000);
  const errors=[],css=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{const pathname=new URL(r.url()).pathname;if(pathname==='/style.css'||pathname==='/shared/style.css')css.push({path:pathname,status:r.status(),contentType:r.headers()['content-type']||''});});
  const button=name=>page.getByRole('button',{name,exact:true});
  const label=name=>page.getByLabel(name,{exact:true});
  const rail=page.getByRole('navigation',{name:'Library collections'});
  const results=page.getByRole('list',{name:'Search results'});
  const inspector=page.getByRole('region',{name:'Selected record'});
  const dialog=page.getByRole('dialog',{name:'Library operation'});
  const shot=async(name,focus)=>{if(output){await page.evaluate(()=>window.scrollTo(0,0));if(focus)await focus.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled',fullPage:false});}};
  const trace=(action,details={})=>log.trace.push({action,...details});
  const activeLibrary=async()=>{const field=label('Authorized library');assert.equal(await field.inputValue(),library);assert.deepEqual(await field.locator('option').evaluateAll(xs=>xs.map(x=>x.value)),[library]);};
  const verifyRows=async records=>{
   const wanted=records.map(r=>[r.title,r.authors.join(', '),String(r.year)]);
   if(wanted.length){await results.getByRole('listitem').nth(wanted.length-1).waitFor();const rows=await results.getByRole('listitem').evaluateAll(xs=>xs.map(x=>[x.querySelector('.record').textContent,x.querySelector('.result-authors').textContent,x.querySelector('.result-year').textContent]));
    assert.deepEqual(rows,wanted);
   }else await page.getByText('No results. Try a broader search.',{exact:true}).waitFor();
  };
  await page.goto(host.accessUrl);
  await page.getByRole('heading',{name:'Library records',exact:true}).waitFor();
  await verifyRows(visibleBefore);await activeLibrary();
  const geometry=await page.evaluate(()=>{
    const mast=document.querySelector('.library-masthead'),row=document.querySelector('.result-row');
    return {accent:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),mastDisplay:getComputedStyle(mast).display,rowDisplay:getComputedStyle(row).display,rowMinHeight:getComputedStyle(row).minHeight,documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
  });
  assert(css.some(x=>x.path==='/style.css'&&x.status===200&&x.contentType.startsWith('text/css')));
  assert(css.some(x=>x.path==='/shared/style.css'&&x.status===200&&x.contentType.startsWith('text/css')));
  assert.equal(geometry.accent,'#254f7a');assert.equal(geometry.mastDisplay,'flex');assert.equal(geometry.rowDisplay,'grid');assert.equal(geometry.rowMinHeight,'27px');assert(geometry.documentWidth<=width);
  const collectionButtons=await rail.getByRole('button').count();assert.equal(collectionButtons,groupsBefore.length+1);
  trace('cold start, CSS and authorized library',{seedTotalRecords:before.records.length,visibleRecords:visibleBefore.length,collections:groupsBefore.length,css,geometry,coreLibraryId:library});
  await shot('01-cold');
  await rail.getByRole('button',{name:collectionName,exact:true}).click();
  const collection=groupsBefore.find(c=>c.name===collectionName);assert(collection.member_ids.includes(existing.id));
  await verifyRows(visibleBefore.filter(r=>collection.member_ids.includes(r.id)));
  assert.equal(await rail.getByRole('button',{name:collectionName,exact:true}).getAttribute('aria-pressed'),'true');
  const term=history?'Example':'Field Notes';
  if(history){
   await page.getByText('Filters',{exact:true}).click();await label('Reading status').selectOption('read');
  }
  await label('Search by title or author').fill(term);await button('Search').click();
  const q={library_id:library,query:term,...(history?{reading_status:'read'}:{})};
  const filtered=(await agent.call('library.search',q)).records.filter(r=>collection.member_ids.includes(r.id));
  assert.equal(filtered.length,history?7:1);await verifyRows(filtered);
  trace('collection/search/filter matches independent Agent',{collectionId:collection.id,memberCount:collection.member_ids.length,filteredCount:filtered.length,query:term,filteredIds:filtered.map(r=>r.id)});
  if(history&&output&&process.env.PALE_FACTS_JS){
   const facts=await page.evaluate('('+fs.readFileSync(process.env.PALE_FACTS_JS,'utf8')+')()');
   Object.assign(facts,{url:'PALE local / Research Library / Fieldwork protocols',shot:'02-filtered.png'});
   fs.writeFileSync(path.join(output,'candidate.json'),JSON.stringify({'populated-library-search':facts},null,2)+'\n');
  }
  await shot('02-filtered');
  await results.getByRole('button',{name:existing.title,exact:true}).click();
  await inspector.getByRole('heading',{name:existing.title,exact:true}).waitFor();
  const opened=await get(existing.id);
  assert(await inspector.getByText(opened.record.authors.join(', '),{exact:true}).isVisible());
  assert(await inspector.getByText(String(opened.record.year),{exact:true}).isVisible());
  assert(await inspector.getByRole('heading',{name:'Your private notes',exact:true}).isVisible());
  if(!history){assert.deepEqual(opened.notes,[]);assert.equal(await inspector.getByText('Check method',{exact:true}).count(),0);}
  trace('selected record metadata and note visibility confirmed',{recordId:opened.record.id,ownNotes:opened.notes.length});
  await shot('03-detail',inspector.getByRole('heading',{name:existing.title,exact:true}));
  await button('Catalog').click();
  const importTitle=history?existing.title:'Synthetic Survey';
  await label('Search by title or author').fill(importTitle);await button('Search').click();
  const importButton=button('Import '+importTitle);
  await importButton.click();await shot('04-import-dialog');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.deepEqual((await data()).records,before.records);
  await importButton.click();await dialog.getByRole('button',{name:'Confirm',exact:true}).click();
  await dialog.getByRole('alert').filter({hasText:history?/Already imported/i:/denied|not permitted/i}).waitFor();
  assert.deepEqual((await data()).records,before.records);
  trace('import cancel and denial preserve records',{reason:history?'exact history catalog entries already imported':'smoke starts with viewer grant',count:(await data()).records.length});
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  let target=existing;
  if(!history){
   const event=require(dir+'/examples/scenario.json'),b=await snap();
   assert.equal((await infra.call('env.apply_event',{expected_version:b.version,event})).status,'committed');
   await button('Refresh').click();await importButton.click();
   await dialog.getByRole('button',{name:'Confirm',exact:true}).click();await dialog.waitFor({state:'hidden'});
   await inspector.getByRole('heading',{name:importTitle,exact:true}).waitFor();
   assert.equal((await data()).records.length,3);
   target=(await read()).find(r=>r.title===importTitle);assert(target);
   const core=await data();assert.equal(core.records.filter(r=>r.catalog_id==='catalog-18'&&r.library_id===library).length,1);
   trace('synthetic editor grant and confirmed import',{recordId:target.id,coreRecordCount:core.records.length});
   await button('Collections').click();
   const block=page.locator('section.query-result').filter({has:page.getByRole('heading',{name:collectionName,exact:true})});
   await block.getByLabel('Choose an item').selectOption(target.id);
   await block.getByRole('button',{name:'Add to collection',exact:true}).click();await dialog.getByRole('button',{name:'Confirm',exact:true}).click();await dialog.waitFor({state:'hidden'});
   // Wait for Core read-back and rendered operation before switching context.
   await block.getByRole('button',{name:'Remove from collection',exact:true}).waitFor();
   const newMembers=(await groups()).find(c=>c.id===collection.id).member_ids;assert.deepEqual(newMembers,[...collection.member_ids,target.id]);
   assert.deepEqual((await data()).collections.find(c=>c.id===collection.id).member_ids,newMembers);
   trace('explicit collection membership appears in Agent and Infra',{collectionId:collection.id,members:newMembers});
  }
  await rail.getByRole('button',{name:collectionName,exact:true}).click();
  await label('Search by title or author').fill(target.title);
  if(history){
   await label('Search by title or author').fill(target.title); // matched read filter persisted within browser session
  }
  await button('Search').click();await results.getByRole('button',{name:target.title,exact:true}).click();
  await inspector.getByRole('heading',{name:target.title,exact:true}).waitFor();
  await button('Edit your private note').click();
  const message='Synthetic December 30 cold-start note '+kind;
  assert.equal(await dialog.locator('textarea').count(),1);await dialog.locator('textarea').fill(message);
  await dialog.getByRole('button',{name:'Confirm',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await inspector.getByText(message,{exact:true}).waitFor();
  const readback=await get(target.id);
  assert.deepEqual(readback.notes,[{record_id:target.id,author:owner,text:message}]);
  assert.deepEqual((await data()).notes.find(n=>n.record_id===target.id&&n.author===owner),readback.notes[0]);
  trace('private note committed with same record ID; Agent/Infra agree',{recordId:target.id,principal:owner,noteText:message});
  await shot('05-note',inspector.getByText(message,{exact:true}));
  await page.reload();
  await rail.getByRole('button',{name:collectionName,exact:true}).waitFor();
  await activeLibrary();
  assert.equal(await rail.getByRole('button',{name:collectionName,exact:true}).getAttribute('aria-pressed'),'true');
  const refreshedCollection=(await groups()).find(c=>c.id===collection.id);
  await verifyRows((await read()).filter(r=>refreshedCollection.member_ids.includes(r.id)));
  await results.getByRole('button',{name:target.title,exact:true}).click();await inspector.getByText(message,{exact:true}).waitFor();
  assert.deepEqual((await get(target.id)).notes,readback.notes);
  assert.deepEqual((await data()).collections.find(c=>c.id===collection.id).member_ids,refreshedCollection.member_ids);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  trace('hard reload: same authorized library and collection, exact rows, note survives',{recordId:target.id,libraryId:library,memberIds:refreshedCollection.member_ids,errors});
  await shot('06-reloaded-note',inspector.getByText(message,{exact:true}));
  log.status='PASS';
  console.log('PASS',kind,width,height,JSON.stringify(log.trace.map(x=>x.action)));
 }catch(e){log.status='FAIL';log.error=e.message;throw e;}
 finally{
  if(output)fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(log,null,2)+'\n');
  await browser?.close();await agent?.close();await infra?.close();await host?.close();p.cleanup();fs.rmSync(stateDir,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
