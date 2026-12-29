'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,apply,load}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const case_id='R202611-12',run='review-message-browser',start='2026-11-28T17:00:00Z';
async function hostUrl(host){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Web Host did not start')),15000);
  host.once('exit',code=>{clearTimeout(timer);reject(Error('Web Host exited '+code));});
  host.stdout.on('data',chunk=>{
   const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_-]+/);
   if(match){clearTimeout(timer);resolve(match[0]);}
  });
 });
}
(async()=>{
 const f=session();let browser,host;
 try{
  const i=await f.make('infra',run),a=await f.make('agent',run);
  await load(i,start,data,bundle);
  const initial=accept(await business(a,'read_case',{id:case_id})).item;
  assert.equal(initial.status,'closed');
  accept(await business(a,'save_watch',{id:case_id,change_types:['admin_update','resolved'],request_id:'watch',expected_version:(await snap(i)).version}),'committed');
  accept(await apply(i,{event_id:'review-inspection',at:'2026-11-28T17:01:00Z',operation:'civic311.case_admin_updated',payload:{case_id,update_code:'inspection_logged'}}),'committed');
  accept(await apply(i,{event_id:'review-reopen',at:'2026-11-28T17:02:00Z',operation:'civic311.case_status_changed',payload:{case_id,previous_status:initial.status,new_status:'open'}}),'committed');
  accept(await apply(i,{event_id:'review-close',at:'2026-11-28T17:03:00Z',operation:'civic311.case_status_changed',payload:{case_id,previous_status:'open',new_status:'closed'}}),'committed');
  const expected=['The agency closed this case. This is not proof of repair.','The agency updated the request.'];
  const records=accept(await business(a,'list_activity')).items;
  assert.deepEqual(records.map(x=>x.message),expected);
  assert.deepEqual((await snap(i)).snapshot.data.activity.map(x=>x.message).reverse(),expected);
  host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
  const url=await hostUrl(host);
  const executablePath=process.env.CHROMIUM_PATH||(['/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>fs.existsSync(x)));
  browser=await chromium.launch(executablePath?{executablePath,chromiumSandbox:true}:{chromiumSandbox:true});
  const output=process.env.PALE_EVIDENCE_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'civic311-messages-'));
  fs.mkdirSync(output,{recursive:true});
  const status=[];
  for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
   const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);await page.getByRole('button',{name:'Watches and activity',exact:true}).click();
   const message=page.locator('.reminder').locator('p:first-of-type');
   for(let k=0;k<2;k++){
    if(k)await page.reload();
    await page.getByText(expected[0],{exact:true}).waitFor();
    assert.deepEqual(await message.allTextContents(),records.map(x=>x.message));
   }
   assert.deepEqual(errors,[]);
   await page.screenshot({path:path.join(output,'activity-'+viewport.width+'.png'),fullPage:true});
   status.push(viewport);await page.close();
  }
  fs.writeFileSync(path.join(output,'activity-browser.json'),JSON.stringify({status:'passed',case_id,virtualStart:start,chromium:browser.version(),viewports:status,messages:expected,reload:true},null,2)+'\n');
  console.log('PASS: exact administrative event plus closure; Core/GUI text matches on both viewports and reload.');
 }finally{await browser?.close();host?.kill();await f.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
