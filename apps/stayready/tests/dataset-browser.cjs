'use strict';
// Exercise the actual public Host with every delivered binding. The main
// browser test covers interactions. This one checks content across listings.
const os=require('node:os');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),app=path.resolve(__dirname,'..'),runtime=path.resolve(process.env.PALE_RUNTIME_ROOT||path.join(app,'../../runtime')),registry=path.join(app,'web.registry.json');
const {start}=require(path.join(runtime,'web/server.cjs')),{Client}=require(path.join(runtime,'client.cjs'));
const out=process.env.STAYREADY_REPORT_DIR?path.resolve(process.env.STAYREADY_REPORT_DIR):fs.mkdtempSync(path.join(os.tmpdir(),'stayready-listings-'));
assert(out!==app&&!out.startsWith(app+path.sep),'Evidence output must be outside App inputs');
fs.mkdirSync(out,{recursive:true});
const run='browser-96',stateDir=fs.mkdtempSync(path.join(out,'dataset-'));
const manifest=require(path.join(app,'datasets/manifest.json'));
let browser,reader,infra,host,page;
const report={schema:'stayready.listing-render.v2',passed:false,rows:[],errors:[],network:[]};
const history=require('./guest-history.cjs').historyChecks(out,report);
const routes=require('./declared-routes.cjs').declaredRoutes(report);
(async()=>{
 try{
  host=await start({app:'stayready',registry,stateDir,run,profile:'sandbox'});
  infra=new Client('stayready','infra',run,stateDir,'stayready-browser-infra',{registry:host.registry});await infra.initialize();
  reader=new Client('stayready','agent',run,stateDir,'stayready-browser-reader',{registry:host.registry});await reader.initialize();
  browser=await chromium.launch({headless:true});page=await browser.newPage();page.setDefaultTimeout(5000);
  page.on('request',r=>{if(new URL(r.url()).origin!==new URL(host.url).origin)report.network.push('unexpected external request');});
  page.on('requestfailed',r=>report.network.push(r.url()));
  page.on('response',r=>{if(r.status()>=400)report.network.push([r.url(),r.status()])});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  await page.goto(host.accessUrl);await page.locator('.workspace[aria-busy=false]').waitFor();
  // The baseline also has a guest with an access preference but no booking
  // for that service. The dated histories only have already-arranged access.
  const baseline = await reader.call('stayready.inspect');
  await routes.visit(page, host, 'baseline', baseline.view);
  assert.deepEqual(await reader.call('stayready.inspect'), baseline);
  const before=await infra.call('env.snapshot');let expected=before.version;
  for(const [i,entry] of manifest.scenarios.entries()){
    const data=require(path.join(app,'datasets',entry.file)),binding=require(path.join(app,'datasets',entry.binding_file));
    const {property:p}=data;
    const result=await infra.call('env.load_seed',{expected_version:expected,data,binding,virtual_now:entry.initial_time,request_id:'qa-'+entry.scenario_id});
    assert.equal(result.status,'ready');expected=result.version;
    const width=[390,1360,320,768][i%4];await page.setViewportSize({width,height:844});
    const row={id:entry.scenario_id,property:p.id,width,pages:[]};report.rows.push(row);
    for(const route of ['/hotel','/stay','/services','/requests']){
      await page.goto(host.url+'/#'+route);await page.locator('body[data-route="'+route+'"] .workspace[aria-busy=false]').waitFor();
      const details=await page.evaluate(async()=>{
        await document.fonts.ready;await Promise.all(Array.from(document.images,image=>image.decode()));
        return {text:document.body.innerText,overflow:document.documentElement.scrollWidth>innerWidth,map:document.querySelector('.map-canvas img')?.getAttribute('src'),photo:document.querySelector('img.property-photo')?.getAttribute('src'),facilities:[...document.querySelectorAll('.hotel-facilities li')].map(it=>it.textContent),rating:document.querySelector('.review-score strong')?.textContent,reviews:document.querySelector('.review-score span')?.textContent};
      });
      assert.ok(details.text.includes(p.name)&&details.text.includes(data.stay.booking_reference));
      for (const source of data.sources) {
        const note = source.fields.private_background;
        if (note) assert(!details.text.includes(note),'A private note appeared in the guest view');
      }
      assert.doesNotMatch(details.text,/fictional|synthetic|illustrat|\bfixture\b|environment|generated image|seed data/i);
      if(route==='/stay'){
        const hero = page.locator('.booking-photo');
        details.exterior = await hero.locator('img').getAttribute('src');
        assert.equal(details.exterior, '/media/' + p.id + '.jpg');
        const label = await hero.innerText();
        assert(label.includes(p.name) && label.includes(p.address), entry.scenario_id);
      }
      if(route==='/hotel'){
        assert.equal(details.map,p.location.map);
        assert.equal(await page.locator('.access-route').count(),0);
        assert(details.text.includes('Open 24 hours'));
        assert(details.text.includes('15:00') && details.text.includes('12:00'));
        assert(details.text.includes(data.stay.cancellation_policy));
        assert.doesNotMatch(details.text,/Includes steps|Uses a lift|No lift|front entrance|side street|garden ramp/i);
        assert.equal(details.photo,'/media/'+p.id+'.jpg');
        assert.deepEqual(details.facilities,p.facilities);
        assert.equal(details.rating.trim(),p.rating.score.toFixed(1)+' / '+p.rating.scale);
        assert.equal(details.reviews,p.rating.count.toLocaleString('en-GB')+' reviews on '+p.rating.source);
      }
      delete details.text;row.pages.push({route,...details});
      assert.equal(details.overflow,false);
    }
    const inspected=await reader.call('stayready.inspect');
    assert.equal(inspected.status,'ok');
    assert.deepEqual(inspected.view.requests,data.requests);
    assert.equal(inspected.view.commitments.length,data.commitments.length);
    await history.check(page,host,row,data,entry,inspected.view.commitments);
    await routes.visit(page, host, entry.scenario_id, inspected.view);
    const after=await reader.call('stayready.inspect');
    assert.deepEqual(after.version,expected);
    assert.deepEqual(after.view,inspected.view);
    if(i%15===0)console.log('verified',i+1,p.id,width);
  }
  assert.equal(report.rows.length,96);
  history.finish(manifest);
  routes.finish();
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.network,[]);report.passed=true;
 }catch(error){console.error(error);if(page)await page.screenshot({path:path.join(out,'dataset-failure.png'),fullPage:true});process.exitCode=1;}
 finally{
  await browser?.close();await reader?.close();await infra?.close();await host?.close();fs.rmSync(stateDir,{recursive:true,force:true});
  fs.writeFileSync(path.join(out,'dataset-browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log('passed',report.passed,'rows',report.rows.length,'properties',new Set(report.rows.map(r=>r.property)).size);
 }
})();
