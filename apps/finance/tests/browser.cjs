'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../..'),runtime=process.env.PALE_RUNTIME_ROOT||path.join(root,'runtime');
const {prepare}=require(path.join(runtime,'prepare.cjs')),{start}=require(path.join(runtime,'web/server.cjs')),{Client}=require(path.join(runtime,'client.cjs'));
const {digestTree}=require(path.join(runtime,'verify.cjs'));
const out=path.resolve(process.env.PALE_FINANCE_BROWSER_OUTPUT||path.join(root,'.artifacts/finance-web'));
async function run() {
  fs.mkdirSync(out,{recursive:true});
  const prepared=prepare(path.resolve(__dirname,'..')),checks=[],errors=[];
  let host,infra,agent,browser,page;
  const report={schema:'pale.finance-browser.v1',checked_at:new Date().toISOString(),node:process.version,
    runtime_version:require(path.join(runtime,'package.json')).version,
    desktop_viewport:{width:1280,height:900},package_sha256:digestTree(prepared.model.get('finance').dir),checks,passed:false};
  const check=(name,condition=true)=>{assert.ok(condition,name);checks.push(name);console.log('PASS: '+name);};
  try {
    host=await start({app:'finance',registry:prepared.registry,stateDir:path.join(prepared.root,'state'),run:'finance-browser'});
    infra=new Client('finance','infra',host.run,host.stateDir,'finance-browser-inspector',{registry:prepared.registry});await infra.initialize();
    browser=await chromium.launch({headless:true});report.browser=browser.version();
    page=await browser.newPage({viewport:report.desktop_viewport,baseURL:host.url});page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    const idle=()=>page.locator('#app[aria-busy=false]').waitFor();
    const capture=filename=>page.screenshot({path:path.join(out,filename)});
    const aboveFold=locator=>locator.evaluate(el=>{
      const {top,bottom,left,right}=el.getBoundingClientRect();
      return top>=0&&bottom<=innerHeight&&left>=0&&right<=innerWidth&&bottom>top&&right>left;
    });
    const snapshot=async()=>(await infra.call('env.snapshot')).snapshot;
    const navigate=async label=>{await page.locator('nav').getByRole('button',{name:label,exact:true}).click();await idle();};
    const refresh=async()=>{await page.getByRole('button',{name:'Refresh',exact:true}).click();await idle();};
    const apply=async(operation,payload,id=operation,at)=>{const s=await snapshot();const r=await infra.call('env.apply_event',{expected_version:{epoch:s.epoch,revision:s.revision},event:{event_id:id,at:at||s.virtual_now,operation,payload}});assert.equal(r.status,'committed',r.message);return r;};
    const approve=async p=>apply('finance.decision_recorded',{approval_id:'browser-approval-'+p.id,proposal_id:p.id,proposal_revision:p.revision,decision:'approve',expires_at:p.expires_at,source_ref:'trusted-browser-test-user'},'decision-'+p.id);
    const preview=async(kind,fields={})=>{
      const action=page.url().endsWith('#market')&&kind!=='transfer'
        ? page.locator('.market-order').getByRole('button',{name:kind==='buy'?/^Buy /:/^Sell /})
        : page.getByRole('button',{name:{transfer:'Transfer cash',buy:'Buy shares',sell:'Sell shares'}[kind],exact:true});
      await action.click();
      const form=page.locator('dialog form');
      for(const[key,value]of Object.entries(fields)) {
        const field=form.locator('[data-field="'+key+'"]');
        if(await field.evaluate(e=>e.tagName)==='SELECT')await field.selectOption(String(value));else await field.fill(String(value));
      }
      await form.locator('[data-field=reason]').fill(kind==='transfer'?'Move cash to my brokerage account.':'Adjust my fund position.');
      await capture(kind+'-entry.png');
      await form.getByRole('button',{name:'Create preview',exact:true}).click();
      await page.locator('dialog').waitFor({state:'hidden'});await idle();
      return (await snapshot()).data.proposals.at(-1);
    };
    await page.goto(host.accessUrl);await page.locator('#records .record').first().waitFor();await idle();
    check('Finance opens through the shared Host with its account stylesheet',
      (await page.request.get('/style.css')).ok() &&
      await page.locator('.account-balance').evaluate(el=>getComputedStyle(el).display==='flex'));
    const visibleBalance=page.locator('.account-balance strong');
    const transferButton=page.getByRole('button',{name:'Transfer cash',exact:true});
    const firstTransaction=page.locator('.transaction-row').first();
    check('Banking total excludes brokerage cash and shows expected payroll separately',
      await page.locator('.bank-total').innerText()==='$12,200.00' &&
      await page.locator('.expected-income').innerText().then(text=>text.startsWith('Expected payroll')));
    check('Desktop checking shows the balance, recent transactions and transfer on the first screen',
      await visibleBalance.innerText()==='$4,200.00' && await aboveFold(visibleBalance) &&
      await aboveFold(transferButton) && await aboveFold(firstTransaction) &&
      (await firstTransaction.innerText()).includes('Harbor Electric'));
    await capture('accounts.png');
    await firstTransaction.click();
    check('The recent row opens the same transaction in account activity',
      page.url().endsWith('#activity?account=checking') &&
      await page.locator('.detail h2').innerText()==='Harbor Electric' &&
      await page.locator('#records .record').count()===4);
    await capture('activity.png');
    await page.reload();
    await page.locator('#records .record').first().waitFor();await idle();
    check('Direct activity route and transaction selection survive reload',
      await page.locator('.detail h2').innerText()==='Harbor Electric' &&
      await page.locator('#records .record').count()===4);
    await page.goBack();
    await page.locator('.account-balance').waitFor();
    await page.getByRole('button',{name:'View activity',exact:true}).click();
    await page.getByRole('button',{name:'Show all accounts',exact:true}).click();
    check('Activity can switch from the selected account to all accounts',
      await page.locator('#records .record').count()===12 && page.url().endsWith('#activity'));
    await navigate('Receipts');
    check('A new account explains when a receipt will appear',await page.getByText('Receipts appear after execution.').isVisible());
    await capture('empty-receipts.png');
    await navigate('Accounts');
    await page.locator('[data-record-id=savings]').click();
    check('Account switch shows only the selected account activity',
      await page.locator('.transaction-row').count()===4 &&
      await page.getByText('Savings interest credit',{exact:true}).isVisible() &&
      await page.getByText('Harbor Electric',{exact:true}).count()===0);
    await page.getByRole('button',{name:'Transfer cash',exact:true}).click();
    check('Transfer starts from the selected savings account with a blank amount',
      await page.locator('[data-field=from_account]').inputValue()==='savings' &&
      await page.locator('[data-field=amount]').inputValue()==='');
    await page.locator('[data-field=amount]').fill('9000');
    await page.locator('[data-field=reason]').fill('Move savings.');
    await page.getByRole('button',{name:'Create preview',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Insufficient available cash.'}).waitFor();
    check('A transfer above available cash shows a refusal and creates no proposal',
      (await snapshot()).data.proposals.length===0);
    await capture('transfer-refused.png');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.locator('[data-record-id=checking]').click();
    const p=await preview('transfer',{amount:'100.00'});
    check('Browser preview commits exact parameters without moving money',(await snapshot()).data.accounts[0].balance_cents===420000&&p.parameters.amount_cents===10000);
    await capture('transfer-pending.png');
    const forbidden=await page.evaluate(async()=>{const {csrf}=await(await fetch('/session')).json();return(await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},body:JSON.stringify({name:'env.snapshot',arguments:{}})})).status;});
    check('Business browser cannot access the Infra connection',forbidden===403);
    check('Business browser offers no self-approval button',await page.getByRole('button',{name:/^(Approve|Confirm)$/}).count()===0);
    await approve(p);await refresh();
    await capture('transfer-approved.png');
    const approved=(await snapshot()).data.proposals.find(action=>action.id===p.id);
    let dropped=false;
    await page.route('**/api/call',async route=>{
      const body=route.request().postDataJSON();
      if(!dropped&&body.name==='finance.actions.execute') {dropped=true;await route.fetch();await route.abort('failed');}
      else await route.continue();
    });
    await page.getByRole('button',{name:'Execute transfer',exact:true}).click();
    await page.locator('#status[data-error=true]').waitFor();await idle();
    await page.getByRole('button',{name:'Execute transfer',exact:true}).click();await idle();
    await page.unroute('**/api/call');
    check('A lost committed response retries the original request with one transfer effect',(await snapshot()).data.receipts.length===1&&(await snapshot()).data.accounts[0].balance_cents===410000);
    await page.getByRole('button',{name:'View receipt',exact:true}).click();
    await capture('transfer-result.png');
    await page.reload();await page.locator('#records .record').first().waitFor();await idle();
    check('Browser reload reads the persisted receipt',await page.locator('.detail').innerText().then(t=>t.includes('-$100.00')));
    await capture('transfer-receipt.png');
    const persisted=(await snapshot()).data;
    const receipt=persisted.receipts[0];
    assert.equal(receipt.proposal_id,p.id);
    assert.equal(persisted.accounts.find(account=>account.id==='investing').balance_cents,310000);
    agent=new Client('finance','agent',host.run,host.stateDir,'finance-browser-readback',{registry:prepared.registry});
    await agent.initialize();
    const mcpReceipt=await agent.call('finance.receipts.get',{id:receipt.id});
    const mcpAction=await agent.call('finance.actions.get',{id:p.id});
    const mcpAccounts=await agent.call('finance.accounts.list');
    const mcpActivity=await agent.call('finance.transactions.list',{account_id:'checking'});
    const transfer=mcpActivity.transactions.find(row=>row.receipt_id===receipt.id);
    check('Fresh Agent MCP reads the browser receipt, approval, account balances and transfer entry',
      mcpReceipt.status==='ok' && mcpReceipt.receipt.id===receipt.id &&
      mcpReceipt.receipt.proposal_hash===receipt.proposal_hash &&
      mcpAction.proposal.status==='executed' && mcpAction.proposal.approval.consumed &&
      mcpAccounts.accounts.find(account=>account.id==='checking').balance_cents===410000 &&
      mcpAccounts.accounts.find(account=>account.id==='investing').balance_cents===310000 &&
      transfer?.effects.find(effect=>effect.account_id==='checking').amount_cents===-10000);
    report.transfer={approved_action:approved,receipt,balances_cents:Object.fromEntries(
      persisted.accounts.map(account=>[account.id,account.balance_cents])),receipt_count:persisted.receipts.length,
      agent_mcp_readback:{receipt_id:mcpReceipt.receipt.id,transaction_id:transfer.id,proposal_status:mcpAction.proposal.status}};
    await navigate('Accounts');
    check('Reloaded account shows the debit in its balance and recent activity',
      await visibleBalance.innerText()==='$4,100.00' &&
      (await firstTransaction.innerText()).includes('Move cash to my brokerage account.'));
    await capture('transfer-balance.png');
    await navigate('Holdings');
    const buy=await preview('buy',{quantity:'2'});await approve(buy);await refresh();await capture('buy-approved.png');
    await page.getByRole('button',{name:'Execute buy',exact:true}).click();await idle();
    await page.getByRole('button',{name:'View receipt',exact:true}).click();await capture('buy-result.png');
    await navigate('Holdings');check('Browser buy updates the shared holding to seven shares',(await snapshot()).data.holdings[0].quantity===7);
    check('Holdings values use the current quote and actual acquisition cost',
      await page.locator('.position-summary').innerText().then(text=>text.includes('$350.00')&&text.includes('+$25.00')) &&
      await page.locator('.holding-metrics').innerText().then(text=>text.includes('$46.43')&&text.includes('$325.00')));
    await capture('holdings.png');
    const sell=await preview('sell',{quantity:'1'});await approve(sell);await refresh();await capture('sell-approved.png');
    await page.getByRole('button',{name:'Execute sell',exact:true}).click();await idle();
    await page.getByRole('button',{name:'View receipt',exact:true}).click();await capture('sell-result.png');
    await page.reload();await page.locator('#records .record').first().waitFor();await idle();
    check('Browser sale updates cash and shares and keeps its receipt after reload',
      (await snapshot()).data.holdings[0].quantity===6 && (await snapshot()).data.accounts[2].balance_cents===305000 &&
      (await page.locator('.detail').innerText()).includes('−1 share'));
    await navigate('Market');await page.locator('canvas').waitFor();
    check('Market displays a real locally drawn price chart',await page.locator('canvas').evaluate(c=>c.width>100&&c.height>100));
    await page.screenshot({path:path.join(out,'market.png'),fullPage:true});
    const stale=await preview('buy',{quantity:'1'});await approve(stale);await refresh();
    const staleTicket=page.locator('[data-record-id="'+stale.id+'"] .record-subtitle');
    check('A current approved ticket is ready to execute',await staleTicket.innerText()==='Approved'&&
      await page.getByRole('button',{name:'Execute buy',exact:true}).isVisible());
    await apply('finance.quote_published',{quote_id:'browser-new-quote',instrument_id:'FUND1',price_cents:5100,valid_until:'2026-12-01T09:10:00-08:00'});
    await refresh();
    check('Changed quote requires a new preview in the ticket list and detail',
      await staleTicket.innerText()==='Needs new preview'&&
      await page.getByRole('button',{name:'Execute buy',exact:true}).count()===0&&
      await page.locator('.detail').innerText().then(t=>/Status\s+Needs new preview/.test(t)&&/Quote changed/.test(t)&&/Decision\s+Approved/.test(t)));
    await capture('changed-quote.png');
    await page.getByRole('button',{name:'Cancel action',exact:true}).click();await idle();
    check('Browser cancellation commits without an extra fill',(await snapshot()).data.proposals.at(-1).status==='cancelled'&&(await snapshot()).data.receipts.length===3);
    const debit={account_id:'checking',obligation_id:'rent',occurrence_id:'browser-rent',amount_cents:450000};
    await apply('finance.debit_due',debit,'rent-failed');
    await refresh();await navigate('Activity');
    const failed=(await snapshot()).data.transactions.find(t=>t.status==='failed');
    await page.locator('[data-record-id="'+failed.id+'"]').click();
    check('Failed debit is visible and cash remains unchanged',await page.locator('.detail').innerText().then(t=>t.includes('did not debit'))&&(await snapshot()).data.accounts[0].balance_cents===410000);
    await page.screenshot({path:path.join(out,'failed-debit.png'),fullPage:true});
    await apply('finance.credit_posted',{account_id:'checking',amount_cents:50000,source_ref:'additional-funds'},'additional-credit');
    await apply('finance.debit_due',debit,'rent-paid');
    await apply('finance.balance_check',{account_id:'checking',rule_id:'daily-floor',business_date:'2026-12-01'},'fee-assessment','2026-12-01T23:59:00-08:00');
    let interruptedRead=false;
    await page.route('**/api/call',async route=>{
      if(!interruptedRead&&route.request().postDataJSON().name==='finance.accounts.list') {
        interruptedRead=true;await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Internal local environment error'})});
      } else await route.continue();
    });
    await refresh();await navigate('Accounts');await page.locator('[data-record-id=checking]').click();
    await page.unroute('**/api/call');
    check('A temporary read failure retries once without replaying any write',interruptedRead);
    check('Independent events refresh the browser with the actual fee and cash',await page.locator('.detail').innerText().then(t=>t.includes('$90.00')&&t.includes('$10.00 assessed')));
    const paid=(await snapshot()).data.transactions.find(t=>t.occurrence_id===debit.occurrence_id&&t.status==='paid');
    const recent=page.locator('.transaction-row');
    check('Recent activity shows the successful retry above the earlier failure at the same time',
      paid.at===failed.at&&await recent.count()===4&&
      await recent.nth(1).locator('.transaction-name small').innerText()==='Paid'&&
      await recent.nth(3).locator('.transaction-name small').innerText()==='Not paid');
    await page.screenshot({path:path.join(out,'account-fee.png'),fullPage:true});
    await recent.nth(1).click();
    await page.reload();await page.locator('#records .record').first().waitFor();await idle();
    check('The retried payment opens the paid entry and keeps it selected after reload',
      await page.locator('.detail article').getAttribute('data-selected-id')===paid.id&&
      await page.locator('#records .record').nth(1).getAttribute('data-record-id')===paid.id&&
      await page.locator('#records .record').nth(3).getAttribute('data-record-id')===failed.id);
    await navigate('Accounts');
    for(const width of [320,390,760]) {
      await page.setViewportSize({width,height:844});
      const buttons=page.locator('nav button');
      assert.equal(await buttons.count(),6);
      // Check every edge before Playwright can scroll a clipped control into view.
      const visible=await buttons.evaluateAll(nodes=>nodes.every(button=>{
        const r=button.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth && r.height>=44 &&
          [r.left+2,r.right-2].every(x=>button.contains(document.elementFromPoint(x,r.top+r.height/2)));
      }));
      check('All six navigation controls fit at '+width+'px',visible);
      for(const label of ['Accounts','Holdings','Market','Activity','Actions','Receipts']) {
        await navigate(label);
        assert.equal(await page.locator('nav [aria-current=page]').innerText(),label);
      }
      if(width===390)await capture('mobile-receipts.png');
    }
    await page.setViewportSize({width:390,height:844});
    await navigate('Accounts');
    check('Mobile account view has no horizontal page overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    check('Mobile checking shows the balance, transfer and recent activity on the first screen',
      await aboveFold(visibleBalance) && await aboveFold(transferButton) && await aboveFold(firstTransaction));
    await capture('mobile-accounts.png');
    await navigate('Market');await page.locator('canvas').waitFor();
    check('Mobile chart fits its page',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:path.join(out,'mobile.png'),fullPage:true});
    const reset=await snapshot();assert.equal((await infra.call('env.reset',{expected_version:{epoch:reset.epoch,revision:reset.revision}})).status,'ready');
    await refresh();await navigate('Accounts');
    check('Infra reset restores the original browser-visible baseline',await page.locator('.detail').innerText().then(t=>t.includes('$4,200.00'))&&(await snapshot()).data.receipts.length===0);
    const baseline=await snapshot(),restricted={allow:['finance.accounts.list'],constraints:{}};
    const restrictedLoad=await infra.call('env.load_seed',{expected_version:{epoch:baseline.epoch,revision:baseline.revision},
      request_id:'restricted-browser-load',data:baseline.data,binding:baseline.binding,bundle:baseline.resources.bundle,
      policies:{scenario:restricted,sandbox:restricted},virtual_now:baseline.virtual_now});
    assert.equal(restrictedLoad.status,'ready');
    await refresh();
    check('Restricted discovery hides unavailable actions and reads only permitted accounts',
      await page.getByRole('button',{name:'Transfer cash',exact:true}).count()===0&&await page.locator('nav button').count()===1&&
      await page.locator('.recent-activity').count()===0&&await page.locator('.detail').innerText().then(t=>t.includes('$4,200.00')));
    check('No browser JavaScript errors',errors.length===0);
    report.passed=true;
  } catch(error) {
    report.error=error.stack;
    report.host_errors=host?.client.errors;
    report.infra_errors=infra?.errors;
    if(host?.stateDir)fs.cpSync(host.stateDir,path.join(out,'failure-state'),{recursive:true});
    if(page)await page.screenshot({path:path.join(out,'failed.png'),fullPage:true}).catch(()=>{});
    throw error;
  } finally {
    await browser?.close();await agent?.close();await infra?.close();await host?.close();prepared.cleanup();
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  }
  return report;
}
if(require.main===module)run().then(r=>console.log('Finance: '+r.checks.length+' browser checks passed.')).catch(e=>{console.error(e.stack);process.exitCode=1;});
module.exports={run};
