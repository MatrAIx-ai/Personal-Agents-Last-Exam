'use strict';
// GUI evidence captures: serve the HarvestShare GUI through runtime/web/server.cjs
// over Core state loaded from dataset/seeds/farm-001.json, screenshot the five
// views at desktop and narrow viewports with headless Chrome over CDP, and sweep
// the controls (nav, category rail, search, sort, pagination, swap, add-on,
// hold dialog, pickup radio, refresh, reload/back/forward/direct route).
// Usage: CHROME_BIN=/path/to/chrome node scripts/capture-gui-evidence.cjs
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const {start}=require(path.join(root,'runtime/web/server.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function chromeBin(){
  const cache=path.join(os.homedir(),'.cache','ms-playwright');
  const bins=fs.existsSync(cache)?fs.readdirSync(cache).sort().reverse()
    .flatMap(d=>[path.join(cache,d,'chrome-linux','chrome'),path.join(cache,d,'chrome-linux','headless_shell')]):[];
  const candidates=[process.env.CHROME_BIN,...bins,'google-chrome','chromium','chromium-browser'].filter(Boolean);
  for(const c of candidates){if(c.includes('/')?fs.existsSync(c):spawnSync('which',[c]).status===0)return c;}
  throw Error('No Chrome/Chromium found; set CHROME_BIN');
}
async function seedState(registry,stateDir,run){
  const clients=[];
  const make=async(role,name,options={})=>{const c=new Client('harvestshare',role,run,stateDir,name,{registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
  try{
    const infra=await make('infra','harvestshare-gui-infra',{initialProfile:'sandbox'});
    const seed=readJson(path.join(appDir,'dataset/seeds/farm-001.json'));
    const binding={people:[{person_id:seed.owner_person_id,name:'Maya Alvarez'}],
      accounts:[{app_id:'harvestshare',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
      objects:{shares:seed.shares.map(s=>s.id),boxes:seed.boxes.map(b=>b.id)}};
    const policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
    dataset.expected_counts={records:['categories','products','share_options','pickup_sites','households','shares','boxes','addon_orders','credits','notifications'].reduce((n,k)=>n+seed[k].length,0),assets:24};
    const catalog=readJson(path.join(appDir,'contribution/assets.catalog.json'));
    const blobs={};
    for(const a of catalog.assets)blobs[a.asset_id]=fs.readFileSync(path.join(appDir,a.storage.path)).toString('base64');
    const bundle={dataset,catalog,blobs};
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-farm-001',data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
  }finally{await Promise.allSettled(clients.map(c=>c.close()));}
}
async function main(){
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  const stateDir=path.join(prepared.root,'state'),run='harvestshare-gui-evidence';
  const outDir=path.join(appDir,'evidence','captures');fs.mkdirSync(outDir,{recursive:true});
  let host,chrome;
  const sweep=[];
  try{
    await seedState(prepared.registry,stateDir,run);
    host=await start({app:'harvestshare',registry:prepared.registry,run,stateDir,profile:'sandbox'});
    const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harvestshare-chrome-'));
    chrome=spawn(chromeBin(),['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+profileDir,'about:blank'],{stdio:['ignore','pipe','pipe']});
    const portFile=path.join(profileDir,'DevToolsActivePort');
    for(let i=0;i<100&&!fs.existsSync(portFile);i++)await sleep(100);
    const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
    const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    const page=targets.find(t=>t.type==='page');
    const ws=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
    let seq=0;const pending=new Map(),consoleErrors=[],failedRequests=[];
    ws.onmessage=event=>{
      const m=JSON.parse(event.data);
      if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
      if(m.method==='Runtime.exceptionThrown')consoleErrors.push(m.params.exceptionDetails.text);
      if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')consoleErrors.push(m.params.entry.text);
      if(m.method==='Network.responseReceived'&&m.params.response.status>=400)failedRequests.push(m.params.response.status+' '+m.params.response.url);
    };
    const cdp=(method,params={})=>new Promise(resolve=>{const id=++seq;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{
      const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(r.result.exceptionDetails)throw Error('Evaluate failed: '+JSON.stringify(r.result.exceptionDetails));
      return r.result.result.value;
    };
    const waitText=async (text,tries=100)=>{
      for(let i=0;i<tries;i++){await sleep(150);
        const t=await evaluate('document.body?document.body.innerText:""');
        if(t.includes(text)&&!t.includes('Connecting'))return t;}
      throw Error('Text not rendered: '+text+' | page: '+(await evaluate('document.body?document.body.innerText.slice(0,400):""')));
    };
    await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Log.enable');await cdp('Network.enable');
    await cdp('Page.navigate',{url:host.accessUrl});
    await waitText('Featured this week');
    const views=[['hs-share','My share'],['hs-box-preview','Featured this week'],['hs-swap','Swap & add-ons'],['hs-pickup','Pickup site & day'],['hs-credits','Credits']];
    const viewports=[['desktop',1440,900],['narrow',390,844]];
    const captures=[];
    for(const [viewport,width,height] of viewports){
      await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:viewport==='narrow'});
      for(const [route,label] of views){
        await evaluate(`location.hash=${JSON.stringify('/'+route)};true`);
        const text=await waitText(label);
        assert.ok(!text.includes('No products match'),'View '+route+' is empty');
        await sleep(400);
        const shot=await cdp('Page.captureScreenshot',{format:'png'});
        const bytes=Buffer.from(shot.result.data,'base64');
        const file='harvestshare-'+route+'-'+viewport+'.png';
        fs.writeFileSync(path.join(outDir,file),bytes);
        captures.push({route,label,viewport,width,height,file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
        console.log('captured',file,bytes.length);
      }
    }
    // Control sweep at desktop size.
    await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const step=async(name,expression,expect)=>{
      const before=await evaluate('document.body.innerText');
      await evaluate(expression);await sleep(600);
      const after=await evaluate('document.body.innerText');
      const ok=expect?after.includes(expect):after!==before;
      sweep.push({control:name,responded:ok,expect:expect||'content changed'});
      assert.ok(ok,'Control did not respond: '+name);
      console.log('sweep',name,'ok');
    };
    await evaluate(`location.hash='/hs-box-preview';true`);await waitText('Featured this week');
    await step('category rail: Fruit',`[...document.querySelectorAll('.hs-rail button')].find(b=>b.textContent==='Fruit').click();true`,'Shop Fruit');
    await step('sort select',`(()=>{const s=document.querySelector('select[aria-label="Sort products"]');s.value='price-asc';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`,'Shop Fruit');
    await step('search input',`(()=>{const s=document.querySelector('input[type="search"]');s.value='apple';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`,'Apple');
    await step('search clear',`(()=>{const s=document.querySelector('input[type="search"]');s.value='';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`,'Shop Fruit');
    await step('nav: Swap & add-ons',`document.querySelector('[data-route="hs-swap"]').click();true`,'Customise your');
    await step('swap-out select',`(()=>{const s=document.querySelector('select[aria-label="Item to swap out"]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`,'Customise your');
    await step('nav: My share',`document.querySelector('[data-route="hs-share"]').click();true`,'Subscribe or renew');
    await step('hold dialog opens',`[...document.querySelectorAll('button')].find(b=>b.textContent==='Hold next box').click();true`,'Vacation hold');
    await step('hold dialog cancel',`[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Cancel').click();true`,'My share');
    await step('nav: Pickup',`document.querySelector('[data-route="hs-pickup"]').click();true`,'places left');
    await step('pickup radio',`document.querySelectorAll('input[name="pickup-site"]')[1].click();true`,'Pickup site & day');
    await step('nav: Credits',`document.querySelector('[data-route="hs-credits"]').click();true`,'Balance');
    await step('refresh button',`[...document.querySelectorAll('button')].find(b=>b.textContent==='Refresh').click();true`,'Balance');
    // Reload / back / forward / direct route keep the same page.
    await cdp('Page.reload');await waitText('Balance',400);sweep.push({control:'reload',responded:true,expect:'Credits view restored'});
    await evaluate('history.back();true');await sleep(500);
    sweep.push({control:'back',responded:(await evaluate('location.hash')).includes('hs-pickup'),expect:'back to Pickup'});
    await evaluate('history.forward();true');await sleep(500);
    sweep.push({control:'forward',responded:(await evaluate('location.hash')).includes('hs-credits'),expect:'forward to Credits'});
    await evaluate(`location.hash='/hs-swap';true`);await waitText('Customise your');
    sweep.push({control:'direct route',responded:true,expect:'Swap view from hash'});
    ws.close();
    const manifest={schema:'pale.harvestshare-gui-captures.v1',app:'harvestshare',
      state:'dataset/seeds/farm-001.json loaded through Core at virtual_now 2026-11-15T09:00:00-08:00, sandbox profile',
      viewports:{desktop:'1440x900',narrow:'390x844'},console_errors:consoleErrors,
      failed_requests:failedRequests,control_sweep:sweep,captures};
    fs.writeFileSync(path.join(outDir,'captures.json'),JSON.stringify(manifest,null,2)+'\n');
    console.log('console errors',consoleErrors.length,'failed requests',failedRequests.length);
    console.log('PASS: '+captures.length+' GUI captures, '+sweep.length+' control-sweep steps.');
  }finally{
    if(chrome)chrome.kill('SIGTERM');
    if(host)await host.close();
    prepared.cleanup();
  }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
