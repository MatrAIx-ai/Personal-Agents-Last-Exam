'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const {Client}=require('../../../runtime/client.cjs');
const {cities}=require('../src/cities.cjs'),{historyPackage}=require('../src/history-package.cjs');
const app=path.resolve(__dirname,'..'),out=path.resolve(app,'../../.artifacts/uber/cities');
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'uber-cities-'));
  const report={schema:'uber.cities-evidence.v1',app_version:require('../app.json').version,captured_at:new Date().toISOString(),passed:false,cities:[]};
  let browser,child,infra,agent;
  async function stop(){
    await agent?.close();agent=null;await infra?.close();infra=null;
    if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),5000);await done;clearTimeout(timer);}child=null;
  }
  try{
    browser=await chromium.launch({headless:true});
    for(const city of cities().filter(c=>c.id!=='chicago')){
      const run='city-'+city.id,entry={id:city.id,checks:[],captures:[]};report.cities.push(entry);
      const check=(name,condition)=>{assert.ok(condition,city.id+': '+name);entry.checks.push(name);};
      child=spawn(process.execPath,[path.join(app,'scripts/serve.cjs'),'--city',city.id,'--run',run,'--state-dir',stateDir,'--history','builtin','--step-ms','300'],{stdio:['ignore','pipe','pipe']});
      let stderr='';child.stderr.on('data',b=>{stderr+=b;});
      const url=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('Launcher timeout: '+stderr)),20000);child.stdout.on('data',b=>{output+=b;const m=output.match(/Open (http:\/\/[^\s]+)/);if(m){clearTimeout(timer);resolve(m[1]);}});child.once('exit',code=>{clearTimeout(timer);reject(Error('Launcher exit '+code+': '+stderr));});});
      infra=new Client('uber','infra',run,stateDir,'city-inspector',{registry:path.join(app,'registry.json')});await infra.initialize();
      agent=new Client('uber','agent',run,stateDir,'city-rider',{registry:path.join(app,'registry.json')});await agent.initialize();
      const initial=await infra.call('env.snapshot'),payload=historyPackage(undefined,city.id);
      assert.deepEqual(initial.snapshot.data,payload.data);
      check('Launcher imports city-specific history and clock',initial.snapshot.virtual_now===payload.virtual_now);
      const catalog=await agent.call('uber.cities.list');check('MCP lists all cities and identifies this run',catalog.items.length===cities().length&&catalog.current_city_id===city.id);
      const context=await browser.newContext({viewport:{width:1365,height:920}}),external=[],errors=[],maps=[];
      await context.route('**/*',route=>{const host=new URL(route.request().url()).hostname;if(['127.0.0.1','localhost','[::1]'].includes(host))return route.continue();external.push(host);return route.abort();});
      const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(new URL(r.url()).pathname.startsWith(city.map_path+'/')&&r.ok())maps.push(new URL(r.url()).pathname);});
      async function shot(label){const file=city.id+'-'+label+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});entry.captures.push({file,label,viewport:page.viewportSize()});}
      await page.goto(url);try { await page.getByRole('heading',{name:'Get a ride'}).waitFor(); } catch (error) { console.error(JSON.stringify({body:await page.locator('body').innerText(),errors,external})); throw error; }
      check('GUI identifies selected city',(await page.locator('.city').textContent())===city.name);
      await page.getByRole('button',{name:'Search',exact:true}).click();
      await page.waitForFunction(()=>/km.*min drive/.test(document.querySelector('#map-caption').textContent));await shot('quote');
      check('City road map and selected route load locally',maps.includes(city.map_path+'/topo.jpg')&&maps.some(p=>p.includes('/osm-')));
      await page.getByRole('button',{name:'Confirm ride',exact:true}).click();
      await page.locator('[data-testid=ride-status][data-status=completed]').waitFor();await page.getByRole('region',{name:'Receipt',exact:true}).waitFor();await shot('receipt');
      const completed=(await infra.call('env.snapshot')).snapshot.data;
      const live=completed.trips.find(t=>!t.provenance),receipt=(await agent.call('uber.receipts.get',{id:live.receipt_id})).receipt;
      check('New ride completes with a matching MCP receipt',completed.trips.length===337&&receipt.amount_cents===completed.quotes.find(q=>q.id===live.quote_id).fare_cents);
      await page.getByRole('button',{name:'Activity',exact:true}).click();
      await page.locator('#history-month').fill('2025-10');await page.locator('#history-status').selectOption('completed');await page.getByRole('button',{name:'Search history',exact:true}).click();
      const filtered=await agent.call('uber.rides.list',{month:'2025-10',status:'completed',order:'newest'});
      check('GUI and MCP month/status filters agree',(await page.locator('[data-testid=history-summary]').textContent()).startsWith(filtered.total+' trips')&&filtered.total>0);
      check('Activity declares local timezone',(await page.locator('#panel').textContent()).includes(city.timezone));
      await page.setViewportSize({width:390,height:844});await shot('history-mobile');
      check('Mobile page fits viewport',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      const snapshot=await infra.call('env.snapshot');const reset=await infra.call('env.reset',{expected_version:snapshot.version});assert.equal(reset.status,'ready');assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,initial.snapshot.data);
      check('Reset restores this city and its 336 historical trips',true);
      check('No browser errors or external requests',!errors.length&&!external.length);assert.equal(stderr,'');
      entry.locations=completed.locations.length;entry.routes=completed.routes.length;entry.receipt_cents=receipt.amount_cents;entry.timezone=city.timezone;
      await context.close();await stop();
      // Reusing another city's run must fail before a Web Host is opened.
      const rejected=spawn(process.execPath,[path.join(app,'scripts/serve.cjs'),'--city','chicago','--run',run,'--state-dir',stateDir],{stdio:['ignore','pipe','pipe']});let rejection='';rejected.stderr.on('data',b=>{rejection+=b;});
      const code=await new Promise(resolve=>rejected.once('exit',resolve));check('Launcher refuses cross-city run reuse',code!==0&&rejection.includes('another city'));
      console.log('PASS '+city.id+' '+entry.checks.length+' integration checks');
    }
    report.passed=true;
  }finally{await stop();await browser?.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');fs.rmSync(stateDir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
