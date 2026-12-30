'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {launch}=require('../examples/web-demo.cjs');
const {Client}=require('../../../runtime/client.cjs');

async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-recovery-'));
 let host,browser,infra,seq=0;
 const errors=[],checks=[];
 try{
  host=await launch({stateDir:dir,run:'recovery',persona:'ruth'});
  infra=new Client('mendline','infra',host.run,dir,'review',{registry:path.resolve(__dirname,'../registry.json')});
  await infra.initialize();
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  const snapshot=()=>infra.call('env.snapshot');
  async function write(tool,args){
   const r=await host.client.call('mendline.'+tool,{...args,expected_version:(await snapshot()).version,request_id:'setup-'+(++seq)});
   assert.equal(r.status,'committed',JSON.stringify(r).slice(0,350));return r.job;
  }
  const item_id='ruth-item-1',service_episode=item_id+'-winter-visit';
  async function event(operation){
   const s=await snapshot();
   const payload={item_id,service_episode};
   if(operation==='assessment.issue')payload.assessment_spec_id=service_episode+'-assessment';
   const r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'event-'+(++seq),at:s.snapshot.virtual_now,operation,payload}});
   assert.equal(r.status,'committed',operation+' '+JSON.stringify(r).slice(0,300));
  }
  const click=async name=>{
   await page.getByRole('button',{name,exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
  };
  const open=async(view,id)=>{
   const url=new URL(host.accessUrl);url.hash='';url.search=new URLSearchParams({view,job:id});
   await page.goto(url.href);await page.locator('.repair-heading').waitFor();
  };
  await page.goto(host.accessUrl);await page.locator('.repair-card').first().waitFor();
  const jobs=async()=>(await snapshot()).snapshot.data.jobs;
  const accept=async id=>{
   const j=(await jobs()).find(x=>x.id===id);
   return write('quote.accept',{job_id:id,quote_id:j.quotes[0].id,disposition:'return'});
  };
  const status=page.locator('#status');
  async function interrupt(tool,read,label,retry){
   const ids=[];let dropped=false;
   await page.route('**/api/call',async route=>{
    const body=route.request().postDataJSON();
    if(body.name==='mendline.'+tool)ids.push(body.arguments.request_id);
    if(ids.length&&!dropped&&body.name==='mendline.'+read){
     dropped=true;return route.abort('connectionfailed');
    }
    return route.continue();
   });
   await click(label);assert(dropped);
   const first=await status.innerText(),before=await jobs();
   await click(retry);
   const second=await status.innerText();
   await page.unroute('**/api/call');
   assert.deepEqual(await jobs(),before);
   checks.push({tool,read,first,second,writes:ids.length});
  }
  await open('item','job-32');
  const request=page.getByLabel('Repair request',{exact:true});
  await request.fill('Keep both sleeve hems intact.');
  for(const label of ['Requests','New repair']){
   await click(label);
   await page.goBack();
   await request.waitFor();
   assert.equal(await request.inputValue(),'Keep both sleeve hems intact.');
  }
  await accept('job-31');await open('ticket','job-31');
  await interrupt('ticket.approve','jobs.list','Approve this work ticket','Approve this work ticket');
  assert.equal((await jobs()).find(j=>j.id==='job-31').status,'approved');
  await page.setViewportSize({width:390,height:844});
  await click('New repair');
  await page.locator('select[name=item_id]').selectOption(item_id);
  await page.getByLabel('What would you like repaired?',{exact:true}).fill('Secure the quilt cuff.');
  await interrupt('intake.create','item.list','Create repair','Create repair');
  const a=(await jobs()).at(-1);
  assert.equal(new URL(page.url()).searchParams.get('job'),a.id);
  await event('custody.collect');await event('custody.receive');await event('assessment.issue');
  await write('ticket.cancel',{job_id:a.id});
  const b=await write('intake.create',{item_id,brief:'Support the original cuff in place.'});
  await event('assessment.issue');
  const accepted=await accept(b.id);
  await write('ticket.approve',{job_id:b.id,ticket_revision:accepted.ticket.revision});
  await event('production.start');await event('production.complete');
  await write('return.book',{job_id:b.id,address:'Fictional household',window:{start:'2027-01-02T14:00:00Z',end:'2027-01-02T18:00:00Z'}});
  for(const [operation,hour] of [['carrier.collect',14],['carrier.deliver',15]]){
   const clock=await infra.call('env.advance_time',{expected_version:(await snapshot()).version,virtual_now:'2027-01-02T'+hour+':00:00Z',request_id:'clock-'+hour});
   assert.equal(clock.status,'committed');await event(operation);
  }
  const returned=page.getByText('The textile was returned with the later repair.',{exact:true});
  await open('returns',a.id);assert.equal(await returned.count(),1);
  await open('invoices',a.id);await interrupt('job.close','jobs.list','Close repair','Refresh');
  assert.equal((await jobs()).find(j=>j.id===a.id).status,'closed');
  await open('returns',a.id);
  console.log(JSON.stringify({checks,closedReturn:await returned.count(),errors}));
  assert.equal(await returned.count(),1);
  assert.equal(await page.getByText(/Follow the newest repair/).count(),0);
  for(const check of checks){
   assert.match(check.first,/saved.*refresh/i);assert.doesNotMatch(check.first,/not saved/i);
   assert.equal(check.second,'Saved. Records refreshed.');assert.equal(check.writes,1);
  }
  assert.deepEqual(errors,[]);
 }finally{
  await browser?.close();await infra?.close();await host?.close();fs.rmSync(dir,{recursive:true,force:true});
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
