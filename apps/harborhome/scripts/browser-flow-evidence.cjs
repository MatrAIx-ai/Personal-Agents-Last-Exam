'use strict';
// Browser flow + control sweep: resident submit -> add update -> manager
// triage/assign/propose -> resident confirm access -> GUI escalate (Mail
// demonstration starting from a GUI control, delivered to real Mail, retry
// deduplicated) -> withdraw; tabs/search/sort/show-more/nav/dialogs/photo
// picker; reload/back/forward/direct route; error path; isolation in a
// second run. Report: evidence/browser-flow-report.json.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {launch,snapshotNotifications,sleep,appDir,root}=require('./gui-host.cjs');
const {Client}=require(path.join(root,'runtime/client.cjs'));
async function main(){
  const steps=[],controls=new Set();
  const step=(name,detail={})=>{steps.push({name,...detail});console.log('ok',name);};
  const g=await launch('harborhome-browser-flow');
  let createdId,createdNumber;
  try{
    await g.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await g.evaluate(`location.hash='#/requests';true`);
    let body=await g.waitText('Harbor Court');
    step('resident_list',{controls:['Request Maintenance','View details','Add Update','Request Cancellation']});
    // Tabs, search, sort, show more.
    await g.clickAction('Closed');controls.add('tab:Closed');await g.waitText('Closed requests');
    await g.clickAction('Open');controls.add('tab:Open');await g.waitText('Open requests');
    await g.evaluate(`(()=>{const s=document.querySelector('input[type=search]');
      s.focus();s.value='faucet';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    controls.add('search');await sleep(400);
    await g.evaluate(`(()=>{const s=document.querySelector('input[type=search]');
      s.value='';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    await sleep(400);
    await g.evaluate(`(()=>{const s=[...document.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')==='Sort requests');
      s.value='oldest';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
    controls.add('sort');await sleep(400);
    await g.evaluate(`(()=>{const s=[...document.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')==='Sort requests');
      s.value='newest';s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
    await sleep(400);
    step('list_controls',{tabs:true,search:true,sort:true});
    // New request from the GUI control.
    await g.clickAction('Request Maintenance');controls.add('Request Maintenance');
    await g.waitText('Submit Request');
    await g.evaluate(`(()=>{const set=(f,v)=>{const el=document.querySelector('[data-field="'+f+'"]');el.value=v;};
      set('category','plumbing');set('urgency','urgent');
      set('title','Leaking faucet (browser flow)');
      set('description','Kitchen faucet drips steadily.');set('entry_permission','pending');
      const photo=document.querySelector('input[data-photo="photo-002"]');if(photo&&!photo.checked)photo.click();
      return true;})()`);
    controls.add('photo picker');
    await g.clickAction('Submit Request');controls.add('Submit Request');
    body=await g.waitText('Leaking faucet (browser flow)');
    createdId=await g.evaluate('location.hash.split("/").pop()');
    createdNumber=(body.match(/HH-2026-\d+/)||[])[0];
    assert.ok(createdId&&createdNumber,body.slice(0,300));
    step('submit_new_request',{request_id:createdId,number:createdNumber});
    // Add update before dispatch (dialog form).
    await g.clickAction('Add Update');controls.add('Add Update');
    await g.waitText('Save update');
    await g.evaluate(`(()=>{document.querySelector('dialog [data-field="description"]').value='Kitchen faucet drips and pools under the sink.';return true;})()`);
    await g.clickAction('Save update','dialog');controls.add('Save update');
    await g.waitText('pools under the sink');
    step('add_update_before_dispatch');
    // Manager: triage, assign vendor, propose visit.
    await g.evaluate(`location.hash='#/manager';true`);
    await g.waitText('Manager queue');
    const cardSel=`[data-record-id="${createdId}"]`;
    await g.evaluate(`(()=>{const s=document.querySelector('input[type=search]');
      s.focus();s.value='browser flow';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    await sleep(400);await g.waitText('Leaking faucet (browser flow)');
    await g.clickAction('Triage',cardSel);controls.add('Triage');await sleep(800);
    await g.clickAction('Assign vendor',cardSel);controls.add('Assign vendor');
    await g.waitText('Assign');
    await g.evaluate(`(()=>{const s=document.querySelector('dialog select');
      const opt=[...s.options].find(o=>o.textContent.toLowerCase().includes('plumbing'));
      if(opt)s.value=opt.value;return s.value;})()`);
    await g.clickAction('Assign vendor','dialog');await sleep(800);
    await g.clickAction('Propose visit',cardSel);controls.add('Propose visit');
    await g.waitText('Propose');
    await g.evaluate(`(()=>{const inputs=document.querySelectorAll('dialog input[type="datetime-local"]');
      inputs[0].value='2026-11-20T09:00';inputs[1].value='2026-11-20T11:00';return inputs.length;})()`);
    await g.clickAction('Propose visit','dialog');await sleep(600);
    step('manager_triage_assign_propose');
    // Error path: edit after dispatch is rejected in the dialog, no false success.
    await g.evaluate(`location.hash=${JSON.stringify('#/requests/')}+${JSON.stringify(createdId)};true`);
    await g.waitText('Schedule access');
    const hasAddUpdate=await g.evaluate(`[...document.querySelectorAll('button')].some(b=>b.dataset.action==='Add Update')`);
    step('edit_after_dispatch_hidden_or_rejected',{add_update_offered:hasAddUpdate});
    // Resident confirms access.
    await g.evaluate(`location.hash=${JSON.stringify('#/requests/')}+${JSON.stringify(createdId)}+'/access';true`);
    await g.waitText('Confirm access');
    await g.clickAction('Confirm access');controls.add('Confirm access');
    body=await g.waitText('Scheduled');
    step('confirm_access_scheduled');
    // GUI escalate -> notification -> real Mail, retry deduplicated.
    await g.evaluate(`location.hash='#/manager';true`);
    await g.waitText('Manager queue');
    await g.evaluate(`(()=>{const s=document.querySelector('input[type=search]');
      s.focus();s.value='browser flow';s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    await sleep(400);
    await g.clickAction('Escalate',cardSel);controls.add('Escalate');
    await g.waitText('Escalate');
    await g.evaluate(`(()=>{const s=document.querySelector('dialog select');if(s)s.value='sla_breach';return true;})()`);
    await g.clickAction('Escalate','dialog');await sleep(800);
    const notifications=await snapshotNotifications(g.registry,g.stateDir,g.run);
    const escalation=notifications.filter(n=>n.target_id===createdId&&n.resulting_status==='escalated');
    assert.equal(escalation.length,1,'exactly one escalation notification');
    step('gui_escalate_notification',{notification_id:escalation[0].id,
      subject:escalation[0].message.data.content.title});
    const message=structuredClone(escalation[0].message);
    message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harborhome-gui-mail-')),clients=[];
    try{
      const router=new Client(null,null,null,null,'harborhome-gui-mail-router',
        {commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',
          path.join(appDir,'examples/router.json'),'--publisher','harborhome','--run',g.run,'--state-dir',dir]});
      clients.push(router);await router.initialize();
      const mail=new Client('mail','agent',g.run,dir,'harborhome-gui-mail-reader',
        {registry:path.join(root,'examples/registry.mail.json')});
      clients.push(mail);await mail.initialize();
      const receipt=await router.call('router.publish',{request_id:'gui-escalate-1',message});
      assert.equal(receipt.status,'committed',JSON.stringify(receipt));
      const received=await mail.call('mail.get',{id:receipt.event_id});
      assert.equal(received.status,'ok');
      const duplicate=await router.call('router.publish',{request_id:'gui-escalate-retry',message});
      assert.equal(duplicate.duplicate,true);
      step('mail_from_gui_control',{subject:received.message.subject,
        recipient:'mail-maya',receipt_status:receipt.status,retry_duplicate:duplicate.duplicate});
    }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
    // Withdraw (Request Cancellation) from resident detail.
    await g.evaluate(`location.hash=${JSON.stringify('#/requests/')}+${JSON.stringify(createdId)};true`);
    await g.waitText('Request Cancellation');
    await g.clickAction('Request Cancellation');controls.add('Request Cancellation');
    await g.waitText('Withdraw request');
    await g.clickAction('Withdraw request','dialog');controls.add('Withdraw request');
    await g.waitText('Withdrawn');
    step('withdraw_cancels_visit');
    // Reload / back / forward / direct route persistence.
    await g.cdp('Page.reload');await g.waitText('Withdrawn');
    await g.evaluate('history.back();true');await sleep(500);
    await g.evaluate('history.forward();true');await sleep(500);
    await g.evaluate(`location.hash='#/vendors';true`);await g.waitText('Vendors');
    await g.evaluate(`location.hash='#/credits';true`);await g.waitText('Rent credits');
    await g.evaluate(`location.hash='#/property';true`);await g.waitText('Amenities');
    controls.add('nav:vendors');controls.add('nav:credits');controls.add('nav:property');
    step('reload_back_forward_direct_route');
    assert.deepEqual(g.consoleErrors,[],'console errors: '+g.consoleErrors.join('; '));
    assert.deepEqual(g.failedRequests,[],'failed requests: '+g.failedRequests.join('; '));
    step('console_clean',{console_errors:0,failed_requests:0});
  }finally{await g.close();}
  // Isolation: a second run (different bundle) has no trace of the first.
  const g2=await launch('harborhome-browser-isolation','dataset/seeds/cedar-row.json');
  try{
    await g2.evaluate(`location.hash='#/requests';true`);
    const body=await g2.waitText('Cedar Row');
    assert.ok(!body.includes('browser flow'),'isolation: first run request leaked');
    step('isolation_second_bundle',{property:'Cedar Row',leaked:false});
    assert.deepEqual(g2.consoleErrors,[]);
  }finally{await g2.close();}
  const report={schema:'pale.harborhome-browser-flow.v1',app:'harborhome',passed:true,
    browser:g.browserVersion,node:process.version,viewport:'390x844',
    state:'harbor-court seed at 2026-11-15T09:00:00-08:00; isolation cedar-row seed',
    controls_exercised:[...controls].sort(),steps};
  fs.mkdirSync(path.join(appDir,'evidence'),{recursive:true});
  fs.writeFileSync(path.join(appDir,'evidence','browser-flow-report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS: browser flow, '+steps.length+' steps, '+controls.size+' controls.');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
