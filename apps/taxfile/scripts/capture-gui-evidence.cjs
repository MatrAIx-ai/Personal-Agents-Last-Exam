'use strict';
// GUI evidence captures (review #343 / GUI standard #348): serve the TaxFile GUI
// through runtime/web/server.cjs over Core state loaded from the filer-001 seed
// (plus a 2026 import + draft so the draft flow is populated), then screenshot
// the document, draft, filing and notice flows at desktop and narrow viewports
// with headless Chrome over CDP. Reference TurboTax/IRS states require sign-in
// and stay justified N/A (#319); no reference screenshots are redistributed, so
// these captures are the TaxFile side only.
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
  const playwrightCache=path.join(os.homedir(),'.cache','ms-playwright');
  const playwrightBins=fs.existsSync(playwrightCache)?fs.readdirSync(playwrightCache).sort().reverse()
    .flatMap(d=>[path.join(playwrightCache,d,'chrome-linux','chrome'),path.join(playwrightCache,d,'chrome-linux','headless_shell')]):[];
  const candidates=[process.env.CHROME_BIN,...playwrightBins,'google-chrome','chromium','chromium-browser'].filter(Boolean);
  for(const c of candidates){if(c.includes('/')?fs.existsSync(c):spawnSync('which',[c]).status===0)return c;}
  throw Error('No Chrome/Chromium found; set CHROME_BIN');
}
async function seedState(registry,stateDir,run){
  const clients=[];
  const make=async(role,name,options={})=>{const c=new Client('taxfile',role,run,stateDir,name,{registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
  try{
    const infra=await make('infra','taxfile-gui-infra',{initialProfile:'sandbox'});
    const seed=readJson(path.join(appDir,'dataset/seeds/filer-001.json'));
    const binding={people:[{person_id:seed.owner_person_id,name:'Synthetic Filer One'}],
      accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
      objects:{documents:seed.documents.map(d=>d.id)}};
    const policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
    dataset.expected_counts={records:['documents','returns','extensions','refunds','notices','notifications'].reduce((n,k)=>n+seed[k].length,0),assets:0};
    const bundle={dataset,catalog:readJson(path.join(appDir,'contribution/assets.catalog.json')),blobs:{}};
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-filer-001',data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    version=(await infra.call('env.snapshot')).version;
    const agent=await make('agent','taxfile-gui-agent');
    let seq=0;
    for(const [name,args] of [
      ['taxfile.documents.import',{type:'W-2',tax_year:2026,payer:'Synthetic Employer B',amount_cents:7200000,withholding_cents:800000}],
      ['taxfile.returns.prepare_draft',{tax_year:2026}]]){
      const result=await agent.call(name,{expected_version:version,request_id:'gui-seed-'+(++seq),...args});
      assert.equal(result.status,'committed',name+': '+JSON.stringify(result));version=result.version;
    }
  }finally{await Promise.allSettled(clients.map(c=>c.close()));}
}
async function main(){
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  const stateDir=path.join(prepared.root,'state'),run='taxfile-gui-evidence';
  const outDir=path.join(appDir,'evidence','layout');fs.mkdirSync(outDir,{recursive:true});
  let host,chrome;
  try{
    await seedState(prepared.registry,stateDir,run);
    host=await start({app:'taxfile',registry:prepared.registry,run,stateDir,profile:'sandbox'});
    const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-taxfile-chrome-'));
    chrome=spawn(chromeBin(),['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+profileDir,'about:blank'],{stdio:['ignore','pipe','pipe']});
    let portFile=path.join(profileDir,'DevToolsActivePort');
    for(let i=0;i<100&&!fs.existsSync(portFile);i++)await sleep(100);
    const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
    const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    const page=targets.find(t=>t.type==='page');
    const ws=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
    let seq=0;const pending=new Map(),consoleErrors=[];
    ws.onmessage=event=>{
      const m=JSON.parse(event.data);
      if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
      if(m.method==='Runtime.exceptionThrown')consoleErrors.push(m.params.exceptionDetails.text);
      if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')consoleErrors.push(m.params.entry.text);
    };
    const cdp=(method,params={})=>new Promise(resolve=>{const id=++seq;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{
      const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(r.result.exceptionDetails)throw Error('Evaluate failed: '+JSON.stringify(r.result.exceptionDetails));
      return r.result.result.value;
    };
    await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Log.enable');
    await cdp('Page.navigate',{url:host.accessUrl});
    const sections=[['documents','Documents'],['draft','Return draft'],['file','File / extension / amended'],['notices','Notices']];
    const viewports=[['desktop',1440,900],['narrow',390,844]];
    const captures=[];
    for(const [viewport,width,height] of viewports){
      await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:viewport==='narrow'});
      for(const [section,label] of sections){
        await evaluate(`sessionStorage.setItem('taxfile-section',${JSON.stringify(section)});location.reload();true`);
        let text='';
        for(let i=0;i<100;i++){await sleep(150);text=await evaluate('document.body?document.body.innerText:""');if(text.includes(label)&&text.includes('return')&&!text.includes('Loading'))break;}
        assert.ok(text.includes(label),'Section '+section+' did not render: '+text.slice(0,300));
        assert.ok(!text.includes('Nothing here yet'),'Section '+section+' is empty');
        await sleep(300);
        const shot=await cdp('Page.captureScreenshot',{format:'png'});
        const bytes=Buffer.from(shot.result.data,'base64');
        const file='taxfile-'+section+'-'+viewport+'.png';
        fs.writeFileSync(path.join(outDir,file),bytes);
        captures.push({section,label,viewport,width,height,file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
        console.log('captured',file,bytes.length);
      }
    }
    ws.close();
    assert.deepEqual(consoleErrors,[],'Browser console errors: '+consoleErrors.join('; '));
    const manifest={schema:'pale.taxfile-gui-captures.v1',app:'taxfile',state:'dataset/seeds/filer-001.json loaded through Core, plus a synthetic 2026 W-2 import and draft',
      reference:'TurboTax/IRS workflow states require sign-in: justified N/A per #319; public help material is qualitative only and no reference screenshots are redistributed',
      viewports:{desktop:'1440x900',narrow:'390x844'},console_errors:consoleErrors,captures};
    fs.writeFileSync(path.join(outDir,'captures.json'),JSON.stringify(manifest,null,2)+'\n');
    console.log('PASS: '+captures.length+' GUI captures, no console errors.');
  }finally{
    if(chrome)chrome.kill('SIGTERM');
    if(host)await host.close();
    prepared.cleanup();
  }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
