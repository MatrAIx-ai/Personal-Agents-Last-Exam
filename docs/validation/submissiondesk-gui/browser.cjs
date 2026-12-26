'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium,expect} = require('playwright/test');
const root = path.resolve(__dirname,'../../..');
const app = path.join(root,'apps/submissiondesk');
const {start} = require(path.join(root,'runtime/web/server.cjs'));
const {Client} = require(path.join(root,'runtime/client.cjs'));
const {prepare} = require(path.join(root,'runtime/prepare.cjs'));
const {digestTree} = require(path.join(root,'runtime/verify.cjs'));

async function main() {
  const out=path.resolve(process.argv[2]??'.artifacts/submissiondesk-gui');
  fs.mkdirSync(out,{recursive:true});
  const prepared=prepare(app);
  const run='submissiondesk-gui-verification';
  const stateDir=path.join(prepared.root,'state');
  const runtime={registry:prepared.registry};
  const viewport={width:1280,height:900};
  const mobileViewport={width:390,height:844};
  let browser,host,infra,reader;
  const screenshots=[],pageErrors=[];
  try {
    browser=await chromium.launch(process.env.SUBMISSIONDESK_CHROMIUM?
      {executablePath:process.env.SUBMISSIONDESK_CHROMIUM}:{});
    host=await start({app:'submissiondesk',run,stateDir,...runtime});
    infra=new Client('submissiondesk','infra',run,stateDir,'test-infra',runtime);
    reader=new Client('submissiondesk','agent',run,stateDir,'independent-verifier',runtime);
    await infra.initialize();
    await reader.initialize();
    const page=await browser.newPage({viewport});
    page.setDefaultTimeout(5500);
    page.on('pageerror',error=>pageErrors.push(error.message));
    const read=async (tool,args={})=>{
      const result=await reader.call('submissiondesk.'+tool,args);
      assert.equal(result.status,'ok',JSON.stringify(result));
      return result.value;
    };
    const capture=async (file,observation)=>{
      const snapshot=await infra.call('env.snapshot');
      await page.screenshot({path:path.join(out,file+'.png'),fullPage:true});
      screenshots.push({file:file+'.png',observation,version:snapshot.version,viewport:page.viewportSize()});
    };
    const button=(label,scope=page)=>scope.getByRole('button',{name:label,exact:true});
    const status=text=>expect(page.getByRole('status')).toHaveText(text);
    const dialog=page.getByRole('dialog');
    const panel=heading=>page.locator('.desk-panel').filter({has:page.getByRole('heading',{name:heading,exact:true})});
    const bundleNode=id=>panel('Bundles and scoped reviews').locator('article').filter({
      has:page.getByRole('heading',{name:id,exact:true})
    });
    const select=async (field,value)=>dialog.getByLabel(field,{exact:true}).selectOption(value);
    async function bundle(material,order) {
      await button('Create bundle').click();
      await dialog.getByLabel(material,{exact:true}).check();
      if(order) {
        await select('Author 2',order[0]);
        await select('Author 3',order[1]);
      }
      await button('Create bundle',dialog).click();
      await status('Immutable bundle created.');
      return (await read('bundles.list')).items.at(-1);
    }
    async function preview(id) {
      await button('Prepare submission',bundleNode(id)).click();
      await select('Venue','venue-c');
      await button('Preview submission',dialog).click();
    }
    async function requestApproval(b,scope) {
      await button('Request review',bundleNode(b.id)).click();
      await select('Participant','person-reed');
      await select('Review scope',scope);
      await button('Request review',dialog).click();
      await status('Review request recorded.');
      return (await read('requests.list')).items.at(-1);
    }
    async function event(payload,eventId) {
      const current=await infra.call('env.snapshot');
      return infra.call('env.apply_event',{expected_version:current.version,event:{
        event_id:eventId,at:current.snapshot.virtual_now,operation:'approval.reply',payload
      }});
    }

    await page.goto(host.accessUrl);
    await expect(page.getByRole('heading',{name:'Alder replication study'})).toBeVisible();
    await expect(panel('Submissions and receipts')).toContainText('No active submission.');
    await capture('01-paper-empty','Paper workspace, venue policy, materials and empty active submission.');
    const A=await bundle('material-alder-1');
    await preview(A.id);
    await expect(dialog.getByRole('alert')).toHaveText('Register an abstract for this paper and venue first.');
    assert.equal((await read('submissions.list')).items.some(item=>item.paper_id==='paper-alder'),false);
    await capture('02-missing-abstract','Preview refused until a matching registration exists.');
    await button('Back',dialog).click();
    await button('Register abstract').click();
    await select('Venue','venue-c');
    await button('Register abstract',dialog).click();
    await status('Abstract registered.');
    await capture('03-registered','Registered abstract visible alongside the venue cutoffs.');
    const mismatched=await reader.call('submissiondesk.submission.preview',{bundle_id:A.id,venue_id:'venue-w'});
    assert.equal(mismatched.status,'no_abstract');

    const requestA=await requestApproval(A,'claims');
    await expect(bundleNode(A.id)).toContainText('Pending');
    const response={request_id:requestA.id,responder_person_id:'person-reed',status:'approved',
      body:'The claims in this bundle were checked against the study notes.',content_digest:A.content_digest};
    const beforeReject=await read('requests.list');
    assert.equal((await event({...response,content_digest:'0'.repeat(64)},'wrong-digest')).status,'wrong_digest');
    assert.deepEqual(await read('requests.list'),beforeReject);
    assert.equal((await event(response,'approve-bundle-a')).status,'committed');
    await button('Refresh').click();
    await expect(bundleNode(A.id)).toContainText('Approved');
    await bundleNode(A.id).getByText('Exact review reply',{exact:true}).click();
    await capture('04-approval-a','Provider approval is attached to A and its exact digest.');

    await preview(A.id);
    await expect(dialog.getByRole('heading')).toHaveText('Confirm submission');
    await expect(dialog).toContainText(A.content_digest);
    await capture('05-submit-preview','Native preview identifies A before submission.');
    await button('Submit bundle',dialog).click();
    await status('Submission received.');
    const first=(await read('submissions.list')).receipts.at(-1);
    assert.equal(first.bundle_id,A.id);
    await capture('06-a-received','A is the active received bundle.');

    await page.getByText('material-alder-3',{exact:true}).click();
    await button('Derive public artifact').click();
    await dialog.getByLabel('partner-appendix',{exact:true}).check();
    await button('Create artifact',dialog).click();
    await status('Public artifact created.');
    const derived=(await read('materials.list')).items.at(-1);
    assert.deepEqual(derived.omitted_section_ids,['partner-appendix']);
    const B=await bundle(derived.id,['person-ali','person-jun']);
    assert.notEqual(A.content_digest,B.content_digest);
    assert.deepEqual(B.author_person_ids,['person-mara','person-ali','person-jun']);
    const cancelled=await requestApproval(B,'author-order');
    await button('Cancel review request',bundleNode(B.id)).click();
    await button('Confirm cancellation',dialog).click();
    await status('Review request cancelled.');
    assert.equal((await read('requests.list')).items.find(item=>item.id===cancelled.id).status,'cancelled');
    await capture('07-b-prepared','B is a different digest with derived material, reordered authors and a cancelled request.');

    await preview(B.id);
    await expect(dialog.getByRole('heading')).toHaveText('Confirm replacement');
    await expect(dialog).toContainText(B.content_digest);
    await capture('08-replace-preview','Replacement preview identifies B and its new digest.');
    await button('Replace submission',dialog).click();
    await status('Replacement received.');

    const after=(await read('submissions.list'));
    const submission=after.items.find(item=>item.paper_id==='paper-alder'&&item.venue_id==='venue-c');
    const active=after.receipts.find(receipt=>receipt.id===submission.active_receipt_id);
    await page.reload();
    await expect(panel('Submissions and receipts')).toContainText('Active bundle: '+B.id);
    await expect(panel('Submissions and receipts')).toContainText('Submitted · '+A.id);
    await expect(panel('Submissions and receipts')).toContainText('Replaced · '+B.id);
    await expect(bundleNode(A.id)).toContainText('Approved');
    await expect(bundleNode(B.id)).not.toContainText('Approved');
    const persisted=await read('submissions.list');
    const reviews=(await read('requests.list')).items;
    assert.deepEqual(persisted,after);
    assert.equal(active.bundle_id,B.id);
    assert.equal(active.snapshot.content_digest,B.content_digest);
    assert.equal(active.previous_receipt_id,first.id);
    assert.deepEqual(persisted.receipts.find(receipt=>receipt.id===first.id),first);
    assert.equal(first.snapshot.content_digest,A.content_digest);
    assert.equal(reviews.find(item=>item.id===requestA.id).reply.content_digest,A.content_digest);
    assert.equal(reviews.some(item=>item.bundle_id===B.id&&item.status==='approved'),false);
    for(const material of active.snapshot.materials)
      assert.equal(material.sections.some(part=>part.id==='partner-appendix'),false);
    await capture('09-b-reloaded','After reload, the browser and independent Agent connection agree that B is active, A is retained and A alone has approval.');
    await page.setViewportSize(mobileViewport);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await capture('10-mobile','Replacement and preserved receipt history at a 390-pixel viewport.');
    await page.setViewportSize(viewport);

    await button('Withdraw submission').click();
    await button('Confirm withdrawal',dialog).click();
    await status('Submission withdrawn.');
    await expect(panel('Submissions and receipts')).toContainText('No active submission.');
    assert.equal((await read('submissions.list')).receipts.at(-1).previous_receipt_id,active.id);
    await capture('11-withdrawn','Withdrawal produces a separate receipt and preserves earlier receipts.');
    await button('Cancel abstract').click();
    await button('Confirm cancellation',dialog).click();
    await status('Abstract registration cancelled.');
    await button('Register abstract').click();
    await select('Venue','venue-w');
    const saved=await infra.call('env.snapshot');
    assert.equal((await infra.call('env.advance_time',{expected_version:saved.version,
      virtual_now:'2027-02-03T12:00:00-06:00',request_id:'exact-abstract-cutoff'})).status,'committed');
    await button('Register abstract',dialog).click();
    await expect(dialog.getByRole('alert')).toHaveText('The workspace changed. Close this dialog and refresh before trying again.');
    await capture('12-stale','A modal opened before an Infra update refuses to write with a stale version.');
    await button('Back',dialog).click();
    await button('Refresh').click();
    await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    await button('Register abstract').click();
    await select('Venue','venue-w');
    await button('Register abstract',dialog).click();
    await expect(dialog.getByRole('alert')).toHaveText('The venue deadline has passed.');
    await capture('13-cutoff','The native deadline guard refuses registration at the exact cutoff.');
    await button('Back',dialog).click();
    const denials=await page.evaluate(async ()=>{
      const {csrf}=await (await fetch('/session')).json();
      return Promise.all(['env.reset','env.load_seed','env.apply_event','env.snapshot','env.advance_time'].map(async name=>
        (await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},
          body:JSON.stringify({name,arguments:{}})})).status));
    });
    assert.deepEqual(denials,[403,403,403,403,403]);
    assert.deepEqual(pageErrors,[]);
    const core=require(path.join(root,'runtime/package.json')).version;
    const report={author:'Haixiang Tang',passed:true,browser:'Chromium '+browser.version(),
      node:process.version,public_web_host:core,package_sha256:digestTree(app),viewport,mobile_viewport:mobileViewport,
      account:'desk-mara',permission_denials:denials.length,screenshots,
      readback:{old_bundle:A.id,old_digest:A.content_digest,old_receipt:first.id,new_bundle:B.id,new_digest:B.content_digest,
        active_receipt:active.id,previous_receipt:active.previous_receipt_id,old_approval:requestA.id,new_bundle_approved:false}};
    fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({passed:true,screenshots:screenshots.length,permission_denials:denials.length}));
  } finally {
    await browser?.close();
    await reader?.close();
    await infra?.close();
    await host?.close();
    prepared.cleanup();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
