'use strict';
// A local Chrome executable and Node are sufficient for these five direct-entry checks.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {promisify}=require('node:util');
const execFile=promisify(require('node:child_process').execFile);
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {start}=require(path.join(runtime,'web/server.cjs'));
const views=[
  ['/','Account & usage','Mobile lines'],
  ['/catalog','Compare plans','Choose Unlimited Premium'],
  ['/plan','Manage plan','Preview plan change'],
  ['/passes','Roaming passes','Choose World'],
  ['/statement','Statements & notices','Service receipts']
];
async function main(){
  const chrome=process.env.SIGNALDESK_BROWSER;
  if(!chrome)throw Error('Set SIGNALDESK_BROWSER to the local Chrome or Chromium executable.');
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'signaldesk-offline-'));
  let host;
  try{
    host=await start({app:'signaldesk',registry:path.resolve(__dirname,'../registry.json'),run:'offline',stateDir});
    for(const [route,heading,control] of views){
      const url=new URL(host.accessUrl);
      url.pathname=route;
      const args=['--headless=new','--no-first-run','--disable-background-networking',
        '--disable-component-update','--disable-sync','--no-default-browser-check',
        '--user-data-dir='+path.join(stateDir,'chrome'),'--dump-dom','--virtual-time-budget=8000',url.href];
      const {stdout}=await execFile(chrome,args,{timeout:30000,maxBuffer:4*1024*1024,windowsHide:true});
      assert(stdout.includes('<h1>'+heading.replaceAll('&','&amp;')+'</h1>'),route+' heading');
      assert(stdout.includes(control),route+' workflow');
      assert(stdout.includes('aria-busy="false"'),route+' ready');
      console.log('PASS',route,heading);
    }
  }finally{
    if(host)await host.close();
    fs.rmSync(stateDir,{recursive:true,force:true,maxRetries:5,retryDelay:250});
  }
}
main().catch(error=>{console.error(error.message.replace(/#access=[^\s]+/g,'#access=[redacted]'));process.exitCode=1;});
