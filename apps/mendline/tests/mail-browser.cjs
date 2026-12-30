'use strict';
// Two real WebHosts. Business actions use browser controls; only the trusted host publishes.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
const {message}=require('../src/mail-wire.cjs');
const root=path.resolve(__dirname,'../../..'),registry=path.join(root,'mendline.registry.json');
async function run(){
 require('../examples/verify-dependencies.cjs').verify();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-mail-browser-')),run='mendline-mail-ui',clients=[],hosts=[];
 const captures=process.env.PALE_MENDLINE_MAIL_SCREENSHOTS; if(captures)fs.mkdirSync(captures,{recursive:true});
 let browser;
 const open=async(app,role)=>{const c=new Client(app,role,run,dir,'mail-ui-inspector',{registry});clients.push(c);await c.initialize();return c;};
 try{
  const repairInfra=await open('mendline','infra'),mailInfra=await open('mail','infra');
  const original=await mailInfra.call('env.snapshot'),remap=x=>JSON.parse(JSON.stringify(x).replaceAll('person-maya','person-ruth').replaceAll('maya.main@example.com','ruth@pale.example').replaceAll('Maya Chen','Ruth Bell'));
  const load=await mailInfra.call('env.load_seed',{expected_version:original.version,data:remap(original.snapshot.data),binding:remap(original.snapshot.binding),virtual_now:'2026-12-03T09:00:00-05:00',request_id:'bind-ruth'});assert.equal(load.status,'ready');
  for(const app of ['mendline','mail'])hosts.push(await start({app,registry,run,stateDir:dir}));
  const configFile=path.join(dir,'router.json');fs.writeFileSync(configFile,JSON.stringify({schema_version:2,registry:'mendline.registry.json',publishers:[{app_id:'mendline',account_id:'mendline-ruth',owner_person_id:'person-ruth',package_root:'apps/mendline',contribution_ref:'contribution/contribution.json',allowed_recipients:[{app_id:'mail',account_id:'mail-maya',channel:'channel.email'}]}],authentication:{mode:'trusted-stdio'}}));
  const router=new Client(null,null,null,null,'trusted-ui-publisher',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',configFile,'--publisher','mendline','--run',run,'--state-dir',dir]});clients.push(router);await router.initialize();
  browser=await chromium.launch({headless:true,...(process.env.PALE_BROWSER_EXECUTABLE?{executablePath:process.env.PALE_BROWSER_EXECUTABLE}:{})});
  const repair=await browser.newPage({viewport:{width:1280,height:900}}),mail=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  for(const p of [repair,mail]){p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));}
  const done=p=>p.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
  const click=async(p,name)=>{await p.getByRole('button',{name,exact:true}).click();await done(p);};
  const capture=async(p,name)=>{if(captures)await p.screenshot({path:path.join(captures,name+'.png'),fullPage:true});};
  await repair.goto(hosts[0].accessUrl);await done(repair);await mail.goto(hosts[1].accessUrl);await done(mail);
  await repair.getByLabel('What would you like repaired?',{exact:true}).fill('Compare support with a smooth replacement; return any originals.');await click(repair,'Create repair');await click(repair,'Full service record');
  let s=await repairInfra.call('env.snapshot');const jobId=s.snapshot.data.jobs[0].id;
  const assessed=await repairInfra.call('env.apply_event',{expected_version:s.version,event:{event_id:'assessment-ui',at:s.snapshot.virtual_now,operation:'assessment.issue',payload:{item_id:'Q12',service_episode:'repair-december',assessment_spec_id:'support-and-refresh-v1'}}});assert.equal(assessed.status,'committed');await click(repair,'Refresh');
  await click(repair,'Accept support original');s=await repairInfra.call('env.snapshot');const first=structuredClone(s.snapshot.data.jobs[0].ticket);assert.equal(first.method,'support-original');await capture(repair,'01-first-quote');
  await click(repair,'Accept replace matched fabric');s=await repairInfra.call('env.snapshot');const current=s.snapshot.data.jobs[0];assert.equal(current.ticket.method,'replace-matched-fabric');assert.equal(current.ticket.approval,null);assert.ok(current.ticket.revision>first.revision);await capture(repair,'02-revised-choice');
  const pending=await hosts[0].client.call('mendline.outbound.list'),notice=pending.notices.find(n=>n.job_id===jobId&&n.job_revision===current.revision);assert.equal(notice.action,'quote_accepted');
  const wire=message({source:pending.source,notice,run_id:run,epoch:pending.version.epoch});
  assert.equal(await mail.getByText(wire.data.content.body.text,{exact:true}).count(),0);
  const receipt=await router.call('router.publish',{request_id:'gui-revised-quote',message:wire});assert.equal(receipt.status,'committed',JSON.stringify(receipt));
  const recorded=await repairInfra.call('env.apply_event',{expected_version:pending.version,event:{event_id:'gui-notice-ack',at:notice.at,operation:'notification.delivered',payload:{job_id:jobId,notice_id:notice.id,message_id:wire.id,receiver_event_id:receipt.event_id}}});assert.equal(recorded.status,'committed');
  await click(mail,'Refresh');await mail.locator('.record').filter({hasText:wire.data.content.body.text}).click();await done(mail);
  assert.equal(await mail.locator('.mail-reader h2').innerText(),notice.title);assert.ok((await mail.locator('.mail-reader').innerText()).includes(wire.data.content.body.text));await capture(mail,'03-received-mail');
  const retry=await router.call('router.publish',{request_id:'gui-revised-quote-retry',message:wire});assert.equal(retry.duplicate,true);assert.equal(retry.event_id,receipt.event_id);
  await mail.reload();await done(mail);await mail.locator('.record').filter({hasText:wire.data.content.body.text}).click();await done(mail);await capture(mail,'04-reloaded-mail');
  const received=await mailInfra.call('env.snapshot');assert.equal(received.snapshot.data.messages.filter(m=>m.id===receipt.event_id).length,1);
  assert.equal((await hosts[0].client.call('mendline.outbound.list')).notices.some(n=>n.id===notice.id),false);
  assert.equal((await repairInfra.call('env.snapshot')).snapshot.data.jobs[0].ticket.approval,null);assert.deepEqual(errors,[]);
  return {passed:true,kind:'real Mendline and Mail browser workflow with explicit trusted host publishing',browser:browser.version(),registry:'mendline.registry.json',job_id:jobId,first_ticket:first,current_ticket:current.ticket,wire,receipt,checks:['browser quote change creates a new unapproved ticket revision','Mail has no received notice before host publish','real Mail reader shows the exact received revision notice','router retry retains one receiver message','Mail reload retains received content','source acknowledgement removes only the delivered pending notice','notification never grants production consent','no browser exceptions'],screenshots:captures?['01-first-quote.png','02-revised-choice.png','03-received-mail.png','04-reloaded-mail.png']:[]};
 }finally{await browser?.close();await Promise.allSettled(hosts.map(h=>h.close()));await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
