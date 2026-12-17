'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(path.join(runtime,'prepare.cjs')), {start}=require(path.join(runtime,'web/server.cjs'));
const {Client}=require(path.join(runtime,'client.cjs'));
const out=path.resolve(__dirname,'../../../.artifacts/finance-accounts');
const usd=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const data=require('../fixtures/evaluation.json'), coverage=require('../fixtures/history.json');
async function run(){
  const p=prepare(path.resolve(__dirname,'..')), clients=[], stateDir=path.join(p.root,'state'), errors=[], steps=[];
  const browser=await chromium.launch({headless:true});
  let host;
  async function client(role,run) {
    const c=new Client('finance',role,run,stateDir,'independent-'+role,{registry:p.registry});
    clients.push(c); await c.initialize();return c;
  }
  const load=async (infra,seed,binding)=>infra.call('env.load_seed',{data:seed,binding,virtual_now:coverage.clock,
    request_id:'load-evaluation',expected_version:(await infra.call('env.snapshot')).version});
  try {
    fs.mkdirSync(out,{recursive:true});
    host=await start({app:'finance',registry:p.registry,stateDir,run:'household-one'});
    const infra=await client('infra',host.run), reader=await client('agent',host.run);
    const initial=await load(infra,data);
    assert.equal(initial.status,'ready',initial.message);
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>errors.push(e.message));
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const idle=()=>page.locator('#app[aria-busy=false] #records .record').first().waitFor();
    const row=id=>page.locator('[data-record-id="'+id+'"]');
    const capture=async(file,observed)=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:path.join(out,file+'.png'),fullPage:true});
      steps.push({file:file+'.png',viewport:page.viewportSize(),route:new URL(page.url()).hash,observed});
    };
    const pair=async(file,observed)=>{
      for(const [device,width,height] of [['mobile',390,844],['desktop',1280,900]]) {
        await page.setViewportSize({width,height});await capture(file+'-'+device,observed);
      }
    };
    await page.goto(host.accessUrl);await idle();
    await pair('01-accounts',coverage.balances);
    const accounts=(await reader.call('finance.accounts.list')).accounts;
    for(const [i,id] of ['investing','horizon','investing'].entries()) {
      await row(id).click();await page.reload();await idle();
      const account=accounts.find(a=>a.id===id);
      assert.equal(await page.locator('.detail article').getAttribute('data-selected-id'),id);
      assert.equal(await page.locator('.selected-balance strong').innerText(),usd(account.balance_cents));
      const {transactions}=await reader.call('finance.transactions.list',{account_id:id});
      const recent=transactions.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,4);
      assert.deepEqual(await page.locator('[data-transaction]').evaluateAll(nodes=>nodes.map(n=>n.dataset.transaction)),recent.map(t=>t.id));
      const {holdings}=await reader.call('finance.holdings.list',{account_id:id});
      assert.deepEqual(await page.locator('[data-position]').evaluateAll(nodes=>nodes.map(n=>n.dataset.position)),holdings.map(h=>h.instrument_id));
      for(const h of holdings) {
        const text=await page.locator('[data-position="'+h.instrument_id+'"]').innerText();
        assert.ok(h.account_id===id && text.includes(h.quantity+' shares') && text.includes(usd(h.cost_cents)));
      }
      await capture('0'+(2+i)+'-'+id,{account,holdings,recent:recent.map(t=>t.id)});
    }
    await row('checking').click();await click('View activity');
    const {transactions}=await reader.call('finance.transactions.list',{account_id:'checking'});
    for(const month of ['2025-01','2025-09','2026-12']) {
      await page.getByLabel('Activity month').selectOption(month);
      await page.reload();await idle();
      const ids=transactions.filter(t=>t.at.startsWith(month)).map(t=>t.id).sort();
      assert.ok(ids.length);
      assert.deepEqual(await page.locator('#records .record').evaluateAll(nodes=>nodes.map(n=>n.dataset.recordId).sort()),ids);
      await row(ids[0]).click();
      const txn=transactions.find(t=>t.id===ids[0]);
      assert.equal(await page.locator('.detail h2').innerText(),txn.description);
      await capture('05-'+month,{matched:ids,opened:txn});
    }
    await click('Accounts');await click('Transfer from Everyday checking');
    assert.equal(await page.locator('[data-field=from_account]').inputValue(),'checking');
    await page.locator('[data-field=amount]').fill('100');
    await page.locator('[data-field=reason]').fill('Monthly contribution to Summit.');
    await pair('06-transfer',{source:'checking',destination:'investing',amount_cents:10000});
    await click('Create preview');await page.locator('dialog').waitFor({state:'hidden'});await idle();
    const s=await infra.call('env.snapshot'), proposal=s.snapshot.data.proposals.at(-1);
    assert.equal(proposal.parameters.to_account,'investing');
    await pair('07-preview',proposal.parameters);
    const approval=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'authorize',at:s.snapshot.virtual_now,
      operation:'finance.decision_recorded',payload:{approval_id:'decision',proposal_id:proposal.id,proposal_revision:proposal.revision,
      decision:'approve',expires_at:proposal.expires_at,source_ref:'trusted-owner-decision'}}});
    assert.equal(approval.status,'committed',approval.message);
    await click('Refresh');await click('Execute transfer');await click('View receipt');await page.reload();await idle();
    const after=await reader.call('finance.accounts.list');
    const receipt=(await reader.call('finance.receipts.get',{id:after.receipt_ids[0]})).receipt;
    assert.equal(receipt.proposal_id,proposal.id);
    assert.deepEqual(after.accounts.map(a=>a.balance_cents),accounts.map(a=>a.balance_cents+({checking:-10000,investing:10000}[a.id]||0)));
    await pair('08-receipt',receipt);
    const second=structuredClone(require('../fixtures/minimal.json'));
    second.account_id='workspace-river';second.owner_person_id='person-river';
    for(const a of second.accounts) a.owner_person_id=second.owner_person_id;
    second.accounts[0].name='River checking';
    const binding={people:[{person_id:'person-river',name:'River Bell'}],accounts:[{app_id:'finance',account_id:second.account_id,owner_person_id:'person-river'}],objects:{}};
    const other=await client('infra','household-two'), readOther=await client('agent','household-two');
    const accepted=await load(other,second,binding);
    assert.equal(accepted.status,'ready',accepted.message);
    const alt=await readOther.call('finance.accounts.list');
    assert.deepEqual(alt.accounts,second.accounts);
    assert.deepEqual(alt.receipt_ids,[]);
    assert.equal((await readOther.call('finance.receipts.get',{id:receipt.id})).receipt,undefined);
    assert.deepEqual((await reader.call('finance.accounts.list')).accounts,after.accounts);
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({passed:true,browser:browser.version(),steps,errors,
      owner_isolation:{binding,other:alt.accounts,other_receipt_ids:alt.receipt_ids,first_unchanged:true}},null,2)+'\n');
  }finally{
    await browser.close();for(const c of clients)await c.close();await host?.close();p.cleanup();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
