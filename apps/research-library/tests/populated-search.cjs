'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PALE_PLAYWRIGHT_MODULE||'playwright');
const rt=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(rt+'/prepare.cjs'),{start}=require(rt+'/web/server.cjs'),{Client}=require(rt+'/client.cjs');
const dir=path.resolve(__dirname,'..');
(async()=>{
 const p=prepare(dir), stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'library-populated-')),run='library-search';
 const pack=require(dir+'/data/history-v1/generated/load-seed.json'),library_id='history-library';
 let host,browser,infra,agent;
 try{
  host=await start({app:'library',registry:p.registry,run,stateDir,profile:'scenario'});
  infra=new Client('library','infra',run,stateDir,'search-infra',{registry:p.registry});
  agent=new Client('library','agent',run,stateDir,'search-agent',{registry:p.registry});
  await infra.initialize();await agent.initialize();
  const before=await infra.call('env.snapshot');
  const r=await infra.call('env.load_seed',{...pack,expected_version:before.version,request_id:'load-search-fixture'});
  assert.equal(r.status,'ready',JSON.stringify(r));
  const group=(await agent.call('library.list_collections',{library_id})).collections.find(c=>c.name==='Fieldwork protocols');
  const expected=(await agent.call('library.search',{library_id,reading_status:'read',query:'Example'})).records.filter(r=>group.member_ids.includes(r.id));
  assert.equal(expected.length,7);
  browser=await chromium.launch({chromiumSandbox:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const pg=await browser.newPage({viewport:{width:Number(process.env.PALE_WIDTH||1280),height:Number(process.env.PALE_HEIGHT||820)}});const errors=[];pg.setDefaultTimeout(8000);
  pg.on('pageerror',e=>errors.push(e.message));await pg.goto(host.accessUrl);
  const b=(name)=>pg.getByRole('button',{name,exact:true});
  await pg.getByText('Switch library',{exact:true}).click();
  const address=pg.getByLabel('Library address',{exact:true});await address.fill(library_id);await address.press('Tab');
  const rail=pg.getByRole('navigation',{name:'Library collections'});
  await rail.getByRole('button',{name:'Fieldwork protocols',exact:true}).click();
  await pg.getByText('Filters',{exact:true}).click();await pg.getByLabel('Reading status',{exact:true}).selectOption('read');
  await pg.getByLabel('Search by title or author',{exact:true}).fill('Example');await b('Search').click();
  const list=pg.getByRole('list',{name:'Search results'});
  await list.getByRole('button',{name:expected[0].title,exact:true}).waitFor();
  assert.deepEqual(await list.getByRole('button').allTextContents(),expected.map(x=>x.title));
  assert.equal(await rail.getByRole('button',{name:'Fieldwork protocols',exact:true}).getAttribute('aria-pressed'),'true');
  await pg.getByText('Switch library',{exact:true}).click();
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.EVIDENCE_DIR){
    await pg.screenshot({path:path.join(process.env.EVIDENCE_DIR,'populated-search.png'),animations:'disabled'});
    if(process.env.PALE_FACTS_JS){
      const facts=await pg.evaluate('('+fs.readFileSync(process.env.PALE_FACTS_JS,'utf8')+')()');
      Object.assign(facts,{url:'PALE Web Host / Research Library, populated group collection',shot:path.join(process.env.EVIDENCE_DIR,'populated-search.png')});
      fs.writeFileSync(path.join(process.env.EVIDENCE_DIR,'facts.json'),JSON.stringify({'populated-library-search':facts},null,2)+'\n');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS populated library: '+expected.length+' filtered Core-backed records agree with browser order and selected collection.');
 }finally{
  await browser?.close();await infra?.close();await agent?.close();await host?.close();p.cleanup();
  fs.rmSync(stateDir,{force:true,recursive:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
