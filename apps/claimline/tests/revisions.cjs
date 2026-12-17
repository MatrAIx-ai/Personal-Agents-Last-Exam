'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));


async function run() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claimline-revisions-'));
  const registry = path.join(root, 'apps/claimline/registry.json');
  const out = path.join(root, '.artifacts/claimline-revisions');
  const runId = 'claimline-revisions';
  const checks = [], steps = [];
  fs.mkdirSync(out, {recursive: true});
  let host, browser, infra, reader;
  try {
    host = await start({app: 'claimline', registry, run: runId, stateDir, port: 0});
    infra = new Client('claimline', 'infra', runId, stateDir, 'trusted-browser-fixture', {registry});
    reader = new Client('claimline', 'agent', runId, stateDir, 'independent-readback', {registry});
    await infra.initialize();
    await reader.initialize();
    browser = await chromium.launch({headless: true});
    const desktop = {width: 1440, height: 1000};
    const page = await browser.newPage({viewport: desktop});
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() !== 'error') return;
      errors.push(message.text());
    });
    const click = name => page.getByRole('button', {name, exact: true}).click();
    const nav = name => page.locator('nav').getByRole('button', {name, exact: true}).click();
    const line = id => page.locator('[data-line-id="' + id + '"] .expense-link').click();

    const workspaceRead = () => reader.call('claimline.workspace.get');
    const check = (description, value) => { assert.ok(value, description); checks.push(description); };
    async function capture(name, action, expected, observed, options = {}) {
      const file = name + '.png';
      await page.screenshot({path: path.join(out, file), fullPage: Boolean(options.fullPage)});
      assert.doesNotMatch(await page.locator('body').innerText(), /\[object HTML|\bnull\b/);
      steps.push({action, expected, observed, screenshot: file, viewport: page.viewportSize()});
    }
    async function event(operation, payload, id) {
      const snapshot = await infra.call('env.snapshot');
      const result = await infra.call('env.apply_event', {expected_version: snapshot.version,
        event: {event_id: id, at: snapshot.snapshot.virtual_now, operation, payload}});
      assert.equal(result.status, 'committed', JSON.stringify(result));
    }

    const crypto = require('node:crypto');
    const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
    let counter = 0;
    async function write(name,args) {
      const {version} = await workspaceRead();
      const r = await reader.call('claimline.'+name,{...args,expected_version:version,request_id:'setup-'+ ++counter});
      assert.equal(r.status,'committed',JSON.stringify(r));
      return r;
    }
    const common = {merchant:'Riverside Café',date:'2026-11-03',amount_cents:10000};
    const {line:expense} = await write('lines.create',{...common,report_id:'report-1',category:'meals',
      payment_type:'personal_card',purpose:'Team lunch',purpose_source_ref:'employee-trip-brief',attendees:['Maya Chen']});
    const ids = [], digests = [];
    for (const rev of [1,2]) {
      const items = [{date:common.date,label:'Team lunch',personal:false,category:'meals',amount_cents:rev===1?10000:9000}];
      if (rev===2) items.push({date:common.date,label:'Takeaway',personal:true,category:'personal',amount_cents:1000});
      const bytes = Buffer.from([common.merchant,common.date,'Receipt v'+rev,...items.map(i=>i.label+' $'+i.amount_cents/100),'Total $100.00'].join('\n'));
      const file = {filename:'lunch-v'+rev+'.txt',mime_type:'text/plain',base64:bytes.toString('base64'),sha256:hash(bytes)};
      await event('expense.receipt_delivered',{...common,source_id:'lunch',source_revision:rev,items,file,
        source_ref:'lunch-slip-'+rev,available_until:'2026-11-30T18:00:00Z'},'lunch-'+rev);
      const {receipt} = await write('receipts.register',{source_record_id:'lunch-v'+rev,file});
      ids.push(receipt.id); digests.push(file.sha256);
    }
    await write('matches.confirm',{line_id:expense.id,receipt_id:ids[0]});
    await page.goto(host.accessUrl);
    await click('View findings');
    const finding = page.locator('.finding').filter({hasText:common.merchant}).filter({hasText:'corrected'});
    await finding.waitFor();
    await capture('01-policy','Check policy','Correction linked to the affected expense',{line:expense.id});
    await finding.getByRole('button').click();
    await page.locator('.detail-title').getByText(common.merchant).or(page.locator('.detail-title').filter({hasText:common.merchant})).first().waitFor();
    const row = page.locator('[data-line-id="'+expense.id+'"]');
    const replace = () => row.getByText('Replace',{exact:true}).click();
    await replace();
    const picker = page.getByLabel('Saved original');
    assert.equal(await picker.inputValue(),ids[1]);
    for (const i of [0,1]) {
      await picker.selectOption(ids[i]);
      await page.locator('dialog .receipt-paper').filter({hasText:'Receipt v'+(i+1)}).waitFor();
      await capture('0'+(i+2)+'-picker','Preview v'+(i+1),'Original bytes and revision label agree',{digest:digests[i]});
    }
    await click('Confirm Match'); await page.locator('dialog').waitFor({state:'hidden'});
    await click('Itemize');
    const amounts = page.getByLabel('Item amount');
    assert.deepEqual(await amounts.evaluateAll(nodes=>nodes.map(n=>n.value)),['90','10']);
    assert.ok(await page.getByLabel('Personal item').nth(1).isChecked());
    await capture('04-split','Itemize corrected receipt','Business $90 and personal $10',{id:ids[1]});
    await click('Save Itemization'); await page.locator('dialog').waitFor({state:'hidden'});
    await page.reload(); await line(expense.id);
    await page.locator('.detail-panel .receipt-paper').filter({hasText:'Receipt v2'}).waitFor();
    const readLine = async () => (await workspaceRead()).workspace.lines.find(l=>l.id===expense.id);
    const splitText = await page.locator('.detail-panel').innerText();
    assert.ok(splitText.includes('$90.00') && splitText.includes('$10.00') && !splitText.includes('[object'));
    const saved = await readLine();
    const {file,receipt} = await reader.call('claimline.receipts.read',{id:saved.receipt_id});
    check('Agent reads exact v2 parent and bytes', receipt.source_record_id==='lunch-v2' && receipt.source_revision===2
      && receipt.sha256===digests[1] && hash(Buffer.from(file.base64,'base64'))===receipt.sha256);
    assert.deepEqual(saved.itemizations.map(i=>[i.amount_cents,i.personal]),[[9000,false],[1000,true]]);
    await page.locator('.detail-panel .receipt-paper').scrollIntoViewIfNeeded();
    await capture('05-reloaded','Reload and read via separate Agent','Same correction, digest and amounts',{receipt,items:saved.itemizations});
    await click('Itemize'); await amounts.first().fill('80'); await amounts.last().fill('20');
    await click('Save Itemization'); await page.locator('dialog').waitFor({state:'hidden'});
    for(const id of ids) {
      await replace(); await picker.selectOption(id);
      await page.locator('dialog .notice').filter({hasText:'preserved'}).waitFor();
      await click('Confirm Match'); await page.locator('dialog').waitFor({state:'hidden'});
    }
    await click('Itemize');
    assert.deepEqual(await amounts.evaluateAll(nodes=>nodes.map(n=>n.value)),['80','20']);
    assert.deepEqual((await readLine()).itemizations.map(i=>i.amount_cents),[8000,2000]);
    await capture('06-preserved','Replace v1 with v2 after a manual edit','Review prompt with existing amounts',{business:8000,personal:2000});
    await click('Close');
    const data = require('../fixtures/evaluation.json'), coverage = require('../fixtures/history.json');
    const load = await infra.call('env.load_seed',{data,virtual_now:coverage.clock,request_id:'history',expected_version:(await workspaceRead()).version});
    assert.equal(load.status,'ready',JSON.stringify(load));
    await page.reload();
    for(const [index,prefix] of [[1,'07'],[data.reports.length-1,'08']]) {
      const id = data.reports[index].id;
      await nav('Expense Reports'); await page.locator('[data-report-id="'+id+'"]').click();
      const r = await reader.call('claimline.reports.get',{id});
      assert.equal(r.report.status,'approved');
      assert.equal(r.payment.paid_cents,r.report.snapshots[0].totals.employee_claim_cents);
      await page.locator('.expense-table').waitFor();
      await capture(prefix+'-expenses','Open '+r.report.name,'Historical expenses match Agent',r.report.snapshots[0].lines.map(l=>l.id));
      await click('Review & history');
      await capture(prefix+'-review','Inspect decision','Approved revision',r.reviews);
      await click('Payment details');
      await capture(prefix+'-paid','Inspect reimbursement','Paid in full',r.payment);
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,steps,errors,browser:browser.version(),passed:true},null,2)+'\n');
  } finally {
    await browser?.close(); await reader?.close(); await infra?.close(); await host?.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
