'use strict';
// Shared GUI evidence host: serve HarborHome through runtime/web/server.cjs
// over Core state loaded from the harbor-court seed at the seed clock, and
// drive headless Chromium over CDP. Used by capture/browser-flow evidence.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const {start}=require(path.join(root,'runtime/web/server.cjs'));
const {bundleFor,bindingFor}=require('../examples/interaction-evidence.cjs');
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function chromeBin(){
  const cache=path.join(os.homedir(),'.cache','ms-playwright');
  const bins=fs.existsSync(cache)?fs.readdirSync(cache).sort().reverse()
    .flatMap(d=>[path.join(cache,d,'chrome-linux','chrome'),path.join(cache,d,'chrome-linux','headless_shell'),
      path.join(cache,d,'chrome-headless-shell-linux64','chrome-headless-shell')]):[];
  const candidates=[process.env.CHROME_BIN,...bins,'google-chrome','chromium','chromium-browser'].filter(Boolean);
  for(const c of candidates){if(c.includes('/')?fs.existsSync(c):spawnSync('which',[c]).status===0)return c;}
  throw Error('No Chrome/Chromium found; set CHROME_BIN');
}
async function seedState(registry,stateDir,run,seedFile='dataset/seeds/harbor-court.json'){
  const clients=[];
  const infra=new Client('harborhome','infra',run,stateDir,'harborhome-gui-infra',{registry,initialProfile:'sandbox'});
  clients.push(infra);await infra.initialize();
  try{
    const seed=readJson(path.join(appDir,seedFile));
    const version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-'+run,
      data:seed,binding:bindingFor(seed),policies:readJson(path.join(appDir,'fixtures/policies.json')),
      bundle:bundleFor(seed),virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    return seed;
  }finally{await Promise.allSettled(clients.map(c=>c.close()));}
}
async function snapshotNotifications(registry,stateDir,run){
  const infra=new Client('harborhome','infra',run,stateDir,'harborhome-gui-snapshot',{registry});
  await infra.initialize();
  try{return (await infra.call('env.snapshot')).snapshot.data.notifications;}
  finally{await infra.close();}
}
async function launch(run,seedFile){
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  const stateDir=path.join(prepared.root,'state');
  const seed=await seedState(prepared.registry,stateDir,run,seedFile);
  const host=await start({app:'harborhome',registry:prepared.registry,run,stateDir,profile:'sandbox'});
  const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harborhome-chrome-'));
  const chrome=spawn(chromeBin(),['--headless=new','--no-sandbox','--disable-gpu',
    '--remote-debugging-port=0','--user-data-dir='+profileDir,'about:blank'],{stdio:['ignore','pipe','pipe']});
  const portFile=path.join(profileDir,'DevToolsActivePort');
  for(let i=0;i<100&&!fs.existsSync(portFile);i++)await sleep(100);
  const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
  const version=await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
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
    if(m.method==='Network.loadingFailed')failedRequests.push(m.params.errorText);
    if(m.method==='Network.responseReceived'&&m.params.response.status>=400)
      failedRequests.push(m.params.response.status+' '+m.params.response.url);
  };
  const cdp=(method,params={})=>new Promise(resolve=>{const id=++seq;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{
    const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.result.exceptionDetails)throw Error('Evaluate failed: '+JSON.stringify(r.result.exceptionDetails).slice(0,500));
    return r.result.result.value;
  };
  const waitText=async(text,timeout=15000)=>{
    const t0=Date.now();let body='';
    while(Date.now()-t0<timeout){body=await evaluate('document.body?document.body.innerText:""');
      if(body.includes(text)&&!body.includes('Loading HarborHome'))return body;await sleep(150);}
    throw Error('Timed out waiting for "'+text+'"; body: '+body.slice(0,400));
  };
  const clickAction=async(label,within='')=>{
    const ok=await evaluate(`(()=>{const scope=${within?`document.querySelector(${JSON.stringify(within)})`:'document'};
      const el=[...scope.querySelectorAll('button,a')].find(e=>e.dataset.action===${JSON.stringify(label)}||e.textContent.trim()===${JSON.stringify(label)});
      if(!el)return false;el.click();return true;})()`);
    assert.ok(ok,'control not found: '+label);
  };
  await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Log.enable');await cdp('Network.enable');
  await cdp('Page.navigate',{url:host.accessUrl});
  await waitText('HarborHome');
  return {prepared,host,chrome,ws,cdp,evaluate,waitText,clickAction,consoleErrors,failedRequests,
    browserVersion:version.Browser,seed,stateDir,registry:prepared.registry,run,
    async close(){try{ws.close();}catch{}chrome.kill('SIGTERM');await host.close();prepared.cleanup();
      fs.rmSync(profileDir,{recursive:true,force:true});}};
}
module.exports={launch,snapshotNotifications,sleep,appDir,root};
