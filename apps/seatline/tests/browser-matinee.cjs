'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {packageDir,runtimeDirectory,artifactDirectory}=require('../support/runtime.cjs');
async function run(){
  const runtime=runtimeDirectory(),registry=path.join(packageDir,'registry.json'),run='family';
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'theatre-'));
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'seatline',registry,run,stateDir});
  const {Client}=require(path.join(runtime,'client.cjs')),infra=new Client('seatline','infra',run,stateDir,'test',{registry});
  const browser=await require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  const snap=()=>infra.call('env.snapshot');
  const button=name=>page.getByRole('button',{name,exact:true});
  const out=path.join(artifactDirectory,'family-preview');
  fs.mkdirSync(out,{recursive:true});
  try{
    await infra.initialize();
    const seed=require('../examples/matinee.cjs')();
    const result=await infra.call('env.load_seed',{...seed,request_id:'load',expected_version:(await snap()).version});
    assert.equal(result.status,'ready',JSON.stringify(result).slice(0,240));
    await page.goto(host.accessUrl);
    await page.locator('[data-show="jun19-matinee"] button').click();
    await page.getByLabel('Ticket quantity').selectOption('3');
    assert.equal(await page.locator('.avatar').innerText(),'RC');
    assert.match(await page.locator('.policy-panel').innerText(),/Transfers are closed/);
    const place=id=>page.locator('[data-seat="'+id+'"]');
    const [third,left,right,sixth]=await Promise.all(['E3','E4','E5','E6'].map(id=>place(id).boundingBox()));
    assert.ok(right.x-left.x>left.x-third.x+6 && sixth.x>=right.x+right.width);
    assert.match(await place('E4').getAttribute('aria-label'),/aisle seat/);
    for(const id of ['E1','E2','E3'])await place(id).click();
    await page.screenshot({path:path.join(out,'aisle.png'),fullPage:true});
    await button('Hold and review selected seats').click();
    await button('Confirm purchase').waitFor();
    const review=await page.getByRole('dialog').innerText();
    assert.match(review,/Aisle seat/);assert.match(review,/285.00/);
    await page.screenshot({path:path.join(out,'preview.png')});
    await button('Confirm purchase').click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    const s=await snap();
    assert.equal(s.snapshot.data.orders.at(-1).total_cents,28500);
    assert.deepEqual(errors,[]);
    console.log('PASS: 390 px, separate blocks, aisle labels, 3 seats, $285 purchase');
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-700));throw e;}
  finally{await browser.close();await infra.close();await host.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
