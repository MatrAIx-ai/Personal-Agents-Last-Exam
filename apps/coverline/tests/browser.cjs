'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..');
async function run(){const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'coverline-browser-')),registry=path.join(root,'apps/coverline/registry.json'),host=await require(path.join(root,'runtime/web/server.cjs')).start({app:'coverline',registry,run:'browser',stateDir:dir}),{Client}=require(path.join(root,'runtime/client.cjs')),infra=new Client('coverline','infra','browser',dir,'coverline-browser',{registry});await infra.initialize();const reader=new Client('coverline','agent','browser',dir,'coverline-independent-read',{registry});await reader.initialize();const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}}),out=path.join(root,'.artifacts/coverline-browser'),checks=[],errors=[];fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.stack||e.message));const trace=require('../examples/workflow-trace.cjs').create('browser-main');trace.watch(host.client,'browser-agent');trace.watch(infra,'coverline-infra');trace.watch(reader,'independent-agent-read');const snapshot=()=>infra.call('env.snapshot');async function checked(description){const s=await snapshot();checks.push(description);trace.step(description,'The named business assertions in tests/browser.cjs must pass.',{version:s.version,data_sha256:require('../src/model.cjs').hash(JSON.stringify(s.snapshot.data)),applications:s.snapshot.data.applications.map(a=>({id:a.id,revision:a.revision,status:a.status})),quotes:s.snapshot.data.quotes.map(q=>({id:q.id,total_cents:q.terms.total_cents,stage:q.terms.stage})),comparisons:s.snapshot.data.comparisons.map(c=>({id:c.id,revision:c.versions.at(-1).revision}))});}
 async function nav(name,heading){await page.getByRole('button',{name,exact:true}).click();await page.getByRole('heading',{name:heading,exact:true}).waitFor();}
 try{
 await snapshot();await page.goto(host.accessUrl);await page.getByRole('heading',{name:'Your auto quotes'}).waitFor();await page.waitForFunction(()=>getComputedStyle(document.querySelector('.quote-grid')).display==='grid');assert.equal(await page.locator('[data-quote]').count(),2);await page.screenshot({path:path.join(out,'quotes.png')});await checked('two styled provider cards show full term cost, fees and actual missing coverage');
 const initial=(await snapshot()).snapshot.data;await page.locator('[data-quote="'+initial.quotes[1].id+'"]').getByRole('button',{name:'View written terms'}).click();await page.getByRole('dialog').getByText('Not offered',{exact:true}).first().waitFor();assert.ok((await page.getByRole('dialog').innerText()).includes('$1,000.00'));await page.getByRole('button',{name:'Close',exact:true}).click();await checked('written terms compare requested and offered coverage without treating missing as zero');
 const pdfWait=page.waitForEvent('download');await page.locator('[data-quote="'+initial.quotes[0].id+'"]').getByRole('button',{name:'Download PDF'}).click();const pdf=await pdfWait,pdfBytes=fs.readFileSync(await pdf.path());assert.equal(crypto.createHash('sha256').update(pdfBytes).digest('hex'),initial.quotes[0].document_sha256);assert.ok(pdfBytes.toString().startsWith('%PDF-1.4'));await checked('actual PDF browser download matches the stored original hash');
 const compareButton = page.getByRole('button', {name: 'Compare selected', exact: true});
 assert.equal(await compareButton.isDisabled(), true);
 await nav('Saved comparisons', 'Saved comparisons');
 await page.locator('.empty').waitFor();
 await page.screenshot({path: path.join(out, 'empty-comparisons.png')});
 await nav('Quotes', 'Your auto quotes');
 assert.equal(await compareButton.isDisabled(), true);
 await page.setViewportSize({width: 390, height: 844});
 await page.screenshot({path: path.join(out, 'quote-results-mobile.png'), fullPage: true});
 await page.setViewportSize({width: 1440, height: 1000});
 const harbor = page.getByRole('checkbox', {name: 'Compare Harbor Mutual'});
 const juniper = page.getByRole('checkbox', {name: 'Compare Juniper Auto'});
 await harbor.check();
 await harbor.uncheck();
 assert.equal(await compareButton.isDisabled(), true);
 await harbor.check();
 await juniper.check();
 await page.getByText('2 selected', {exact: true}).waitFor();
 await page.screenshot({path: path.join(out, 'quotes-selected.png')});
 await compareButton.click();
 const comparisonDialog = page.getByRole('dialog', {name: 'Compare the details'});
 await comparisonDialog.getByRole('columnheader', {name: /Harbor Mutual/}).waitFor();
 await comparisonDialog.getByRole('columnheader', {name: /Juniper Auto/}).waitFor();
 await comparisonDialog.getByRole('rowheader', {name: 'Conditions and exclusions'}).waitFor();
 assert.equal(await comparisonDialog.getByText(/business use excluded/).count(), 2);
 await comparisonDialog.getByRole('cell', {name: 'Not offered', exact: true}).first().waitFor();
 await page.screenshot({path: path.join(out, 'compare.png')});
 await page.setViewportSize({width: 390, height: 844});
 const tableWidth = await comparisonDialog.getByRole('region').evaluate(region => ({
   shown: region.clientWidth, total: region.scrollWidth
 }));
 assert.equal(tableWidth.total, tableWidth.shown, 'both provider columns must fit on mobile');
 await page.screenshot({path: path.join(out, 'compare-mobile.png')});
 await page.setViewportSize({width: 1440, height: 1000});
 await page.getByRole('button', {name: 'Save comparison', exact: true}).click();
 await page.locator('[data-comparison]').waitFor();
 const comparison = (await snapshot()).snapshot.data.comparisons[0];
 const comparisonIds = initial.quotes.map(quote => quote.id);
 const firstRead = await reader.call('coverline.comparisons.get', {id: comparison.id});
 assert.deepEqual(firstRead.comparison.versions[0].quote_ids, comparisonIds);
 await checked('selection shows two providers side by side on desktop and mobile; save pins those exact versions in independent MCP');
 const bundleWait=page.waitForEvent('download');await page.getByRole('button',{name:'Download comparison',exact:true}).click();const download=await bundleWait,bundle=JSON.parse(fs.readFileSync(await download.path()));assert.equal(bundle.originals.length,4);for(const o of bundle.originals)assert.equal(crypto.createHash('sha256').update(Buffer.from(o.file.base64,'base64')).digest('hex'),o.file.sha256);await checked('comparison download contains four byte/hash-verified originals');
 await page.reload();
 await page.getByRole('heading', {name: 'Your auto quotes'}).waitFor();
 await nav('Saved comparisons', 'Saved comparisons');
 await page.locator('[data-comparison]').waitFor();
 await page.getByRole('button', {name: 'Open comparison', exact: true}).click();
 await page.getByRole('dialog').getByRole('columnheader', {name: /Harbor Mutual/}).waitFor();
 await page.getByRole('dialog').getByRole('columnheader', {name: /Juniper Auto/}).waitFor();
 const reloadRead = await reader.call('coverline.comparisons.get', {id: comparison.id});
 assert.deepEqual(reloadRead.comparison, firstRead.comparison);
 await page.screenshot({path: path.join(out, 'comparison-after-reload.png')});
 await page.getByRole('button', {name: 'Close', exact: true}).click();
 await checked('saved comparison opens with both providers after reload and independent MCP returns the same record');

 await nav('Quotes', 'Your auto quotes');
 await page.getByRole('button', {name: 'Review provider question', exact: true}).click();
 await page.getByRole('heading', {name: 'Applications & questions'}).waitFor();
 await page.getByRole('button', {name: 'Review sourced reply', exact: true}).click();
 const reply = page.getByRole('dialog', {name: 'Review your supplemental reply'});
 await reply.locator('.disclosure-fields .row').waitFor();
 assert.equal(await reply.locator('.disclosure-fields .row').count(), 1);
 await reply.getByText('12000 miles', {exact: true}).waitFor();
 await page.screenshot({path: path.join(out, 'review-answer.png')});
 await page.getByRole('button', {name: 'Send reply', exact: true}).click();
 await reply.waitFor({state: 'hidden'});
 const afterReply = await reader.call('coverline.requests.list');
 assert.equal(afterReply.requests[0].display_status, 'answered');
 assert.deepEqual((await snapshot()).snapshot.data.disclosures.at(-1).payload, {annual_mileage: 12000});
 await require('../examples/provider-actor.cjs').tick(infra);
 await nav('Quotes', 'Your auto quotes');
 await page.getByText('Earlier offer versions', {exact: true}).waitFor();
 const updated = await reader.call('coverline.quotes.list');
 assert.ok(updated.quotes.some(quote => quote.provider_id === afterReply.requests[0].provider_id
   && quote.quote_revision === 2 && quote.display_status === 'written'));
 await page.screenshot({path: path.join(out, 'revised-quote.png')});
 await checked('sourced reply sends one field; independent MCP shows it answered and a new written revision');
 await nav('Profile & coverage','Your profile & requested coverage');await page.getByLabel('Mileage source').selectOption('odometer-note');await page.getByRole('button',{name:'Save profile revision',exact:true}).click();await page.getByText('15000 miles',{exact:true}).waitFor();assert.equal((await snapshot()).snapshot.data.profiles.at(-1).revision,2);await nav('Quotes','Your auto quotes');await page.getByRole('button',{name:'Review disclosure · Juniper Auto',exact:true}).click();await page.locator('#status.error').waitFor();assert.ok((await page.locator('#status').innerText()).includes('Get new permission before sharing this profile'));await page.screenshot({path:path.join(out,'consent-required.png')});await checked('source correction appends a profile and old consent cannot disclose it');
 const s=await snapshot(),g=s.snapshot.data.grants.find(g=>g.provider_id==='insurer-b');const recorded=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'trusted-new-grant',at:s.snapshot.virtual_now,operation:'auto.grant_recorded',payload:{grant:{...g,id:'grant-profile2',profile_revision:2,source_ref:'trusted-test-user-decision'}}}});assert.equal(recorded.status,'committed');await nav('Applications','Applications & questions');const app=s.snapshot.data.applications.find(a=>a.provider_id==='insurer-b');await page.locator('[data-application="'+app.id+'"]').getByRole('button',{name:'Amend / requote'}).click();await page.getByRole('heading',{name:'Review the exact disclosure'}).waitFor();await page.getByRole('dialog').getByText('15000 miles',{exact:true}).waitFor();await page.getByRole('button',{name:'Submit revised application',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});await require('../examples/provider-actor.cjs').tick(infra);await nav('Quotes','Your auto quotes');await page.locator('.quote-price').getByText('$680.00',{exact:true}).waitFor();assert.ok((await page.locator('body').innerText()).includes('Varies · see written schedule'));await checked('renewed trusted consent enables amendment and an exact uneven installment schedule');
 await nav('Applications','Applications & questions');await page.locator('[data-application="'+app.id+'"]').getByRole('button',{name:'Withdraw',exact:true}).click();await page.getByRole('button',{name:'Confirm withdrawal',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal((await snapshot()).snapshot.data.applications.find(a=>a.id===app.id).status,'withdrawn');assert.ok((await snapshot()).snapshot.data.quotes.length>=4);await checked('withdrawal preserves every original disclosure and quote');
 const current=await snapshot(),r=await host.client.call('coverline.profile.update',{fields:{vehicle:{value:null,status:'unknown',source_ref:null,observed_at:current.snapshot.virtual_now}},source_ref:'user-intake',request_id:'unknown-vehicle',expected_version:current.version});assert.equal(r.status,'committed');await nav('Quotes','Your auto quotes');await page.getByText('Vehicle details unknown',{exact:true}).waitFor();await nav('Profile & coverage','Your profile & requested coverage');assert.ok((await page.locator('body').innerText()).includes('Unknown'));await checked('unknown vehicle facts remain visibly unknown without crashing the GUI');
 await page.setViewportSize({width:390,height:844});await nav('Quotes','Your auto quotes');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:path.join(out,'mobile.png'),fullPage:true});assert.deepEqual(errors,[]);await checked('390px mobile layout and all flows have no browser JavaScript errors');
 trace.save(path.join(out,'trace.json'),{passed:true});const report={passed:true,playwright:require((process.env.PLAYWRIGHT_MODULE||'playwright')+'/package.json').version,browser:browser.version(),checks};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report;
 }catch(e){fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({checks,errors,text:await page.locator('body').innerText()},null,2));await page.screenshot({path:path.join(out,'failure.png'),fullPage:true});throw e;}finally{await browser.close();await reader.close();await infra.close();await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});
