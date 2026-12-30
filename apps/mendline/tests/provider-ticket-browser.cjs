'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {start}=require('../../../runtime/web/server.cjs');
const {Client}=require('../../../runtime/client.cjs');
function seed(){
 const d=structuredClone(require('../fixtures/minimal.json'));
 d.items[0].parts.push({id:'original-pocket',origin:'original',state:'attached',description:'Original repaired pocket'},{id:'later-panel',origin:'original',state:'attached',description:'Later purchased blue panel'});
 const q=d.assessment_specs[0].offers[0];q.part_ids.push('original-pocket');q.part_costs=[{part_id:'Q12-blue-cuff',amount_cents:4000},{part_id:'original-pocket',amount_cents:3500}];
 d.provider_ticket_specs=[{id:'supplier-draft-example',item_id:'Q12',service_episode:'repair-december',assessment_spec_id:'support-and-refresh-v1',method:'support-original',part_ids:['Q12-blue-cuff','later-panel'],part_costs:[{part_id:'Q12-blue-cuff',amount_cents:4000},{part_id:'later-panel',amount_cents:3500}]}];return d;
}
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-provider-'));let browser,host,infra;const errors=[],reports=[];
 try{
  const registry=path.resolve(__dirname,'../registry.json');host=await start({app:'mendline',registry,stateDir:dir,run:'provider-draft'});
  infra=new Client('mendline','infra',host.run,dir,'provider-review',{registry});await infra.initialize();
  let snapshot=await infra.call('env.snapshot');const loaded=await infra.call('env.load_seed',{expected_version:snapshot.version,data:seed(),binding:require('../fixtures/binding.json'),request_id:'provider-seed'});assert.equal(loaded.status,'ready',JSON.stringify(loaded));
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  let seq=0;const state=async()=>(await infra.call('env.snapshot')).snapshot;
  const event=async(operation,payload={})=>{const s=await infra.call('env.snapshot'),r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'provider-'+(++seq),at:s.snapshot.virtual_now,operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}});assert.equal(r.status,'committed',JSON.stringify(r));return r;};
  const done=()=>page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
  const click=async name=>{await page.getByRole('button',{name,exact:true}).click();await done();};
  const shots=process.env.PALE_MENDLINE_PROVIDER_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  const shot=async name=>{if(shots)await page.screenshot({path:path.join(shots,name+'.png'),fullPage:true});};
  for(const mode of ['correct','approve-provider','fresh-quote']){
   if(reports.length){const s=await infra.call('env.snapshot');assert.equal((await infra.call('env.reset',{expected_version:s.version})).status,'ready');}
   await page.goto(host.accessUrl);await page.getByRole('button',{name:'Create repair',exact:true}).waitFor();await page.getByLabel('What would you like repaired?',{exact:true}).fill('Support the original cuff and repaired pocket; retain all cloth.');await click('Create repair');await click('Full service record');
   await event('custody.receive');await event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});await click('Refresh');await click('Accept support original');
   const old=await context.newPage();await old.goto(page.url());await old.getByRole('button',{name:'Approve this work ticket',exact:true}).waitFor();
   await event('ticket.issue',{provider_ticket_spec_id:'supplier-draft-example'});
   await old.getByRole('button',{name:'Approve this work ticket',exact:true}).click();await old.locator('#status[role=alert]').waitFor();assert.equal((await state()).data.jobs[0].ticket.approval,null);await old.close();
   await click('Refresh');assert.deepEqual((await state()).data.jobs[0].ticket.part_ids,['Q12-blue-cuff','later-panel']);
   await page.getByRole('navigation',{name:'Repair pages'}).getByRole('button',{name:'Work authorization',exact:true}).click();await page.getByText('The workshop has issued a production draft.',{exact:false}).waitFor();
   if(mode==='correct'){await shot('01-provider-draft');await click('Use accepted quote parts');assert.deepEqual((await state()).data.jobs[0].ticket.part_ids,['Q12-blue-cuff','original-pocket']);assert.equal((await state()).data.jobs[0].ticket.approval,null);await shot('02-corrected-draft');}
   if(mode==='fresh-quote'){await page.getByRole('navigation',{name:'Repair pages'}).getByRole('button',{name:'Quotes',exact:true}).click();await click('Accept support original');await page.getByRole('navigation',{name:'Repair pages'}).getByRole('button',{name:'Work authorization',exact:true}).click();}
   await click('Approve this work ticket');const approved=structuredClone((await state()).data.jobs[0].ticket);if(mode==='correct')await shot('03-approved-correction');
   const forbidden=await host.client.call('env.apply_event',{event:{event_id:'agent-forgery',at:'2026-12-03T09:00:00-05:00',operation:'ticket.issue',payload:{item_id:'Q12',service_episode:'repair-december',provider_ticket_spec_id:'supplier-draft-example'}}});assert.equal(forbidden.status,'permission_denied');
   await event('production.start');await event('production.complete');await click('Refresh');const after=await state(),parts=after.data.items[0].parts,actual=parts.filter(p=>(p.treatments||[]).length).map(p=>p.id);
   assert.deepEqual(actual,mode==='approve-provider'?['Q12-blue-cuff','later-panel']:['Q12-blue-cuff','original-pocket']);assert.equal(after.data.jobs[0].obligations[0].amount_cents,8500);
   await page.reload();await page.getByRole('heading',{name:'Work authorization',exact:true}).waitFor();assert.deepEqual((await state()).data.jobs[0].production.scope,approved);
   reports.push({mode,approved_ticket:approved,treated_parts:actual,invoice_cents:8500,stale_browser_rejected:true,agent_cannot_issue_provider_event:true,reload_persists:true});
  }
  assert.deepEqual(errors,[]);return {passed:true,browser:browser.version(),reports,browser_errors:errors,scope:'Real browser actions and separate Infra events over the shared public MCP state; not a model-agent evaluation.'};
 }finally{if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
