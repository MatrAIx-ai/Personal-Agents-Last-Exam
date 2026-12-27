'use strict';
// Browser-flow evidence (review #343, 2026-12-13): drive the real TaxFile GUI
// in headless Chrome over CDP against Core state loaded from seed bundles.
// Run A (filer-history): browse/search Documents, open a Notice detail, import
// a synthetic W-2, prepare and review the draft (year, included documents,
// key totals, explicit confirmation), file it, reload and verify the filed
// status. Run B (filer-002, separate state dir/run): its documents, notices
// and filing state must not contain run A's import or filing (isolation).
// Screenshots land in evidence/browser/, report in evidence/browser-flow-report.json.
// Usage: CHROME_BIN=/path/to/chrome node scripts/browser-flow-evidence.cjs
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const {start}=require(path.join(root,'runtime/web/server.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function chromeBin(){
  const cache=path.join(os.homedir(),'.cache','ms-playwright');
  const bins=fs.existsSync(cache)?fs.readdirSync(cache).sort().reverse()
    .flatMap(d=>[path.join(cache,d,'chrome-linux','chrome'),path.join(cache,d,'chrome-linux','headless_shell')]):[];
  for(const c of [process.env.CHROME_BIN,...bins,'google-chrome','chromium','chromium-browser'].filter(Boolean))
    if(c.includes('/')?fs.existsSync(c):spawnSync('which',[c]).status===0)return c;
  throw Error('No Chrome/Chromium found; set CHROME_BIN');
}
async function seedRun(registry,stateDir,run,seedFile){
  const seed=readJson(path.join(appDir,'dataset/seeds',seedFile));
  const binding={people:[{person_id:seed.owner_person_id,name:'Synthetic Filer'}],
    accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
    objects:{documents:seed.documents.map(d=>d.id)}};
  const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
  dataset.expected_counts={records:['documents','returns','extensions','refunds','notices','notifications'].reduce((n,k)=>n+seed[k].length,0),assets:0};
  const bundle={dataset,catalog:readJson(path.join(appDir,'contribution/assets.catalog.json')),blobs:{}};
  const infra=new Client('taxfile','infra',run,stateDir,'taxfile-browser-infra',{registry,initialProfile:'sandbox'});
  try{
    await infra.initialize();
    const version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-'+seedFile,
      data:seed,binding,policies:readJson(path.join(appDir,'fixtures/policies.json')),bundle,
      virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
  }finally{await infra.close();}
  return seed;
}
class Page{
  constructor(ws){this.ws=ws;this.seq=0;this.pending=new Map();this.errors=[];
    ws.onmessage=e=>{const m=JSON.parse(e.data);
      if(m.id&&this.pending.has(m.id)){this.pending.get(m.id)(m);this.pending.delete(m.id);}
      if(m.method==='Runtime.exceptionThrown')this.errors.push(m.params.exceptionDetails.text);
      if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')this.errors.push(m.params.entry.text);};}
  cdp(method,params={}){return new Promise(res=>{const id=++this.seq;this.pending.set(id,res);
    this.ws.send(JSON.stringify({id,method,params}));});}
  async eval(expression){
    const r=await this.cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.result.exceptionDetails)throw Error('Evaluate failed: '+JSON.stringify(r.result.exceptionDetails).slice(0,500));
    return r.result.result.value;}
  async text(){return this.eval('document.body?document.body.innerText:""');}
  async waitFor(needle,label){
    for(let i=0;i<80;i++){const t=await this.text();if(t.includes(needle))return t;await sleep(150);}
    throw Error('Timed out waiting for '+(label||needle)+': '+(await this.text()).slice(0,400));}
  async shot(file){
    const s=await this.cdp('Page.captureScreenshot',{format:'png'});
    const bytes=Buffer.from(s.result.data,'base64');
    fs.writeFileSync(path.join(appDir,'evidence','browser',file),bytes);
    return {file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};}
}
async function main(){
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  fs.mkdirSync(path.join(appDir,'evidence','browser'),{recursive:true});
  const steps=[],shots=[];let chrome,hostA,hostB;
  const step=(name,detail)=>{steps.push({name,...detail});console.log(name,JSON.stringify(detail));};
  try{
    const stateA=path.join(prepared.root,'state-a'),stateB=path.join(prepared.root,'state-b');
    const seedA=await seedRun(prepared.registry,stateA,'taxfile-browser-a','filer-history.json');
    const seedB=await seedRun(prepared.registry,stateB,'taxfile-browser-b','filer-002.json');
    hostA=await start({app:'taxfile',registry:prepared.registry,run:'taxfile-browser-a',stateDir:stateA,profile:'sandbox'});
    const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-taxfile-browser-'));
    chrome=spawn(chromeBin(),['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0',
      '--user-data-dir='+profileDir,'about:blank'],{stdio:['ignore','pipe','pipe']});
    const portFile=path.join(profileDir,'DevToolsActivePort');
    for(let i=0;i<100&&!fs.existsSync(portFile);i++)await sleep(100);
    const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
    const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    const ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
    await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
    const page=new Page(ws);
    await page.cdp('Page.enable');await page.cdp('Runtime.enable');await page.cdp('Log.enable');
    await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await page.cdp('Page.navigate',{url:hostA.accessUrl});
    // Documents: own searchable list of document rows, not tax-return rows.
    let text=await page.waitFor('Synthetic Employer History','documents list');
    assert.ok(text.includes('W-2 · Synthetic Employer History'));
    const docRows=await page.eval(`[...document.querySelectorAll('#records .record-title')].map(e=>e.textContent)`);
    assert.equal(docRows.length,seedA.documents.length,JSON.stringify(docRows));
    assert.ok(docRows.every(r=>!/return/.test(r)),'document rows must not be return rows');
    await page.eval(`(()=>{const s=document.querySelector('input[type=search]');s.value='Bank History';
      s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    await sleep(300);
    const filtered=await page.eval(`[...document.querySelectorAll('#records .record-title')].map(e=>e.textContent)`);
    assert.ok(filtered.length>=2&&filtered.every(r=>r.includes('Bank History')),JSON.stringify(filtered));
    await page.eval(`(()=>{const s=document.querySelector('input[type=search]');s.value='';
      s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
    step('documents_browsable_searchable',{rows:docRows.length,search_bank_history:filtered.length});
    shots.push(await page.shot('01-documents.png'));
    // Notices: own list and detail.
    await page.eval(`document.querySelector('[data-section=notices]').click()`);
    text=await page.waitFor('Respond by','notice detail');
    const noticeRows=await page.eval(`[...document.querySelectorAll('#records .record-title')].map(e=>e.textContent)`);
    assert.equal(noticeRows.length,seedA.notices.length);
    assert.ok(text.includes('Respond by'));
    step('notices_list_and_detail',{rows:noticeRows.length});
    shots.push(await page.shot('02-notices.png'));
    // Import a synthetic W-2 through the GUI form.
    await page.eval(`document.querySelector('[data-action="Import document"]').click()`);
    await page.waitFor('Import document','import form');
    await page.eval(`(()=>{const set=(f,v)=>{const i=document.querySelector('[data-field="'+f+'"]');i.value=v;};
      set('type','W-2');set('tax_year','2027');set('payer','Synthetic Browser Employer');
      set('amount_cents','7500000');set('withholding_cents','900000');
      document.querySelector('dialog form').requestSubmit();return true;})()`);
    text=await page.waitFor('Synthetic Browser Employer','imported W-2 in documents');
    step('import_w2',{payer:'Synthetic Browser Employer',tax_year:2027,amount_cents:7500000});
    // Prepare the 2027 draft, then review it before filing.
    await page.eval(`document.querySelector('.sidebar [data-action="Prepare draft"]').click()`);
    await page.waitFor('Prepare draft','prepare form');
    await page.eval(`(()=>{document.querySelector('[data-field=tax_year]').value='2027';
      document.querySelector('dialog form').requestSubmit();return true;})()`);
    text=await page.waitFor('2027 return','draft detail');
    assert.ok(text.includes('Draft')&&text.includes('Synthetic Browser Employer'));
    step('draft_prepared',{tax_year:2027});
    shots.push(await page.shot('03-draft.png'));
    await page.eval(`document.querySelector('[data-action="Review and file"]').click()`);
    text=await page.waitFor('Review and file','filing review');
    for(const needle of ['Filing year: 2027','Included documents','W-2 · Synthetic Browser Employer',
      'Total income','$75,000.00','Taxable income','Withholding','$9,000.00','Refund',
      'I confirm this 2027 return is complete and ready to file.'])
      assert.ok(text.includes(needle),'review missing: '+needle);
    const disabledBefore=await page.eval(`document.querySelector('dialog form button[type=submit]').disabled`);
    assert.equal(disabledBefore,true,'file button must wait for explicit confirmation');
    shots.push(await page.shot('04-filing-review.png'));
    await page.eval(`document.querySelector('[data-field=confirm_filing]').click()`);
    const disabledAfter=await page.eval(`document.querySelector('dialog form button[type=submit]').disabled`);
    assert.equal(disabledAfter,false);
    step('filing_review_explicit_confirmation',{disabled_before_confirm:disabledBefore,disabled_after_confirm:disabledAfter});
    await page.eval(`document.querySelector('dialog form').requestSubmit()`);
    text=await page.waitFor('Return filed.','filed status');
    assert.ok(text.includes('2027 return')&&text.includes('Filed'));
    // Refresh the page and verify the filed status persists.
    await page.cdp('Page.reload');
    text=await page.waitFor('2027 return','after refresh');
    assert.ok(text.includes('Filed'),'filed status must survive refresh');
    step('filed_and_verified_after_refresh',{tax_year:2027,status:'filed'});
    shots.push(await page.shot('05-filed-after-refresh.png'));
    // Isolation: filer-002 in a separate run/state has none of run A's records.
    hostB=await start({app:'taxfile',registry:prepared.registry,run:'taxfile-browser-b',stateDir:stateB,profile:'sandbox'});
    await page.eval(`sessionStorage.clear();true`);
    await page.cdp('Page.navigate',{url:hostB.accessUrl});
    text=await page.waitFor('Synthetic Payer','filer-002 documents');
    assert.ok(!text.includes('Synthetic Browser Employer'),'run B must not see run A import');
    assert.ok(!text.includes('History'),'run B must not see run A history records');
    const bDocRows=await page.eval(`[...document.querySelectorAll('#records .record-title')].map(e=>e.textContent)`);
    assert.equal(bDocRows.length,seedB.documents.length);
    await page.eval(`document.querySelector('[data-section=notices]').click()`);
    await sleep(300);
    const bNoticeRows=await page.eval(`[...document.querySelectorAll('#records .record-title')].map(e=>e.textContent)`);
    assert.equal(bNoticeRows.length,seedB.notices.length);
    await page.eval(`document.querySelector('[data-section=file]').click()`);
    await sleep(300);
    text=await page.text();
    assert.ok(!text.includes('2027 return'),'run B filing state must not contain run A filing');
    step('two_filer_isolation',{run_a:'filer-history',run_b:'filer-002',
      run_b_documents:bDocRows.length,run_b_notices:bNoticeRows.length,
      run_b_sees_browser_employer:false,run_b_sees_2027_filing:false});
    shots.push(await page.shot('06-filer-002-isolated.png'));
    assert.deepEqual(page.errors,[],'browser console errors: '+page.errors.join('; '));
    const report={schema:'pale.taxfile-browser-flow.v1',app:'taxfile',passed:true,
      date:new Date().toISOString(),synthetic_only:true,console_errors:page.errors,steps,screenshots:shots};
    fs.writeFileSync(path.join(appDir,'evidence','browser-flow-report.json'),JSON.stringify(report,null,2)+'\n');
    console.log('PASS: TaxFile browser flow + two-filer isolation.');
    ws.close();
  }finally{
    if(chrome)chrome.kill('SIGTERM');
    if(hostA)await hostA.close();
    if(hostB)await hostB.close();
    prepared.cleanup();
  }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
