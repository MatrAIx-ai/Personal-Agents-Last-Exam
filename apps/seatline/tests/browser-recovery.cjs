'use strict';
// Exercise the public Host in Chrome. Network faults below only affect this
// browser. A second MCP client checks committed records while the UI is offline.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {packageDir,runtimeDirectory,artifactDirectory}=require('../support/runtime.cjs');
const runtime=runtimeDirectory(),registry=path.join(packageDir,'registry.json');
const {Client}=require(path.join(runtime,'client.cjs'));
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const pair=['seat-p1-7','seat-p1-8'];
const out=path.join(artifactDirectory,'recovery');
const checks=[],errors=[];
function record(item,name,result){
  checks.push({item,name,...result});
  console.log(item,name,JSON.stringify(result));
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'seatline-recovery-')),run='recovery';
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'seatline',registry,run,stateDir});
  const infra=new Client('seatline','infra',run,stateDir,'setup',{registry});
  const reader=new Client('seatline','agent',run,stateDir,'independent',{registry});
  const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL});
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7000);
  const snap=()=>infra.call('env.snapshot');
  const read=async()=>{
    const result=await reader.call('seatline.workspace.get');
    assert.equal(result.status,'ok');
    return result.workspace;
  };
  let base,seq=0;
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
  const dialog=page.getByRole('dialog'),status=page.locator('#status');
  const idle=()=>page.waitForFunction(()=>!document.querySelector('main[aria-busy]'));
  const click=async(name,scope)=>{
    await button(name,scope).click();await idle();
  };
  const shot=async name=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  };
  async function load(width=390,fixture='minimal'){
    await page.goto('about:blank');
    await page.setViewportSize({width,height:width===390?844:900});
    const data=require('../fixtures/'+fixture+'.json'),bundle=structuredClone(base.resources.bundle);
    bundle.dataset.expected_counts.records=require('../plugin.cjs').objects(data).length;
    const result=await infra.call('env.load_seed',{request_id:'scene-'+ ++seq,expected_version:(await snap()).version,
      virtual_now:base.virtual_now,binding:base.binding,data,bundle});
    assert.equal(result.status,'ready',result.message);
    await page.goto(new URL(host.accessUrl).origin);await page.locator('.event-list').waitFor();
  }
  const seat=id=>page.locator('[data-seat="'+id+'"]');
  const hold='Hold and review selected seats';
  async function choose(show='fledermaus'){
    await page.locator('[data-show="'+show+'"] button').click();
    await page.locator('.seat-map').waitFor();await idle();
    for(const id of pair)await seat(id).click();
  }
  async function purchase(fault){
    await load();await choose();await click(hold);
    await dialog.waitFor();
    const before=await read(),preview=before.previews.at(-1),requests=[];
    const endpoint='**/api/call';
    let dropped=false;
    await page.route(endpoint,async route=>{
      const body=route.request().postDataJSON();
      if(body.name==='seatline.purchases.confirm'){
        requests.push(body.arguments);
        if(fault==='before'&&!dropped){
          dropped=true;
          return route.abort('internetdisconnected');
        }
        if(fault==='reply'&&!dropped){
          const response=await route.fetch();
          assert.equal((await response.json()).status,'committed');
          dropped=true;
          return route.abort('connectionreset');
        }
      }
      if(body.name==='seatline.workspace.get'&&requests.length&&!dropped){
        dropped=true;
        await page.context().setOffline(true);
        return route.abort('internetdisconnected');
      }
      return route.continue();
    });
    await page.waitForTimeout(900); // The app guards against a second tap through a new dialog.
    await click('Confirm purchase');
    await dialog.getByRole('alert').waitFor();
    const alert=await dialog.getByRole('alert').innerText();
    assert.ok(dropped);
    const committed=await read();
    const saved=committed.orders.find(o=>o.preview_id===preview.id);
    assert.equal(!!saved,fault!=='before');
    if(fault==='read'||fault==='reload'){
      assert.equal(await button('Confirm purchase').count(),0);
      assert.equal(await button('View order').count(),1);
    }else{
      assert.equal(await button('Confirm purchase').count(),1);
      assert.doesNotMatch(alert,/order confirmed/i);
    }
    await shot(fault+'-disconnected');
    if(fault==='read'){
      // Another attempt before reconnecting must still be read-only.
      await page.waitForTimeout(900);await click('View order');
      await dialog.locator('.form-error').waitFor();
      assert.equal(requests.length,1);
    }
    await page.context().setOffline(false);
    await page.waitForTimeout(900);
    if(fault==='reload'){
      await page.reload();await page.locator('main h1').first().waitFor();
    }else{
      await dialog.locator('button.primary').click();await idle();
    }
    await page.unroute(endpoint);
    const after=await read(),order=after.orders.find(o=>o.preview_id===preview.id);
    assert.ok(order);
    if(saved)assert.equal(order.id,saved.id);
    const shown=await page.locator('[data-order="'+order.id+'"]').isVisible();
    const result={alert,shown,savedBeforeRetry:!!saved,route:new URL(page.url()).hash,confirmCalls:requests.length,
      orders:after.orders.length-before.orders.length,charges:after.transactions.length-before.transactions.length,
      amount:order.total_cents,currency:order.currency,orderNumber:order.order_number,
      retryError:await dialog.isVisible()?await dialog.innerText().then(s=>s.split('\n').at(-1)):null};
    record(4,fault,result);
    await shot(fault+'-result');
    assert.ok(shown);
    assert.equal(result.orders,1);assert.equal(result.charges,1);
    assert.equal(after.transactions.at(-1).order_id,order.id);
    assert.equal(after.transactions.at(-1).amount_cents,order.total_cents);
    assert.equal(after.eur_balance_cents,before.eur_balance_cents-order.total_cents);
    const retryWrite=fault==='reply'||fault==='before';
    assert.equal(requests.length,retryWrite?2:1);
    if(retryWrite)assert.deepEqual(requests[0],requests[1]);
    else assert.match(alert,/confirmed/i);
    assert.equal(await dialog.isVisible(),false);
    assert.match(await page.locator('main').innerText(),new RegExp(order.order_number));
  }
  async function conflict(source){
    await load(1280);
    const show_id='fledermaus',seat_ids=[pair[0]];
    await choose(show_id);
    const {version,snapshot}=await snap();
    const result=source==='hold'?
      await reader.call('seatline.holds.create',{expected_version:version,request_id:'second-client',show_id,seat_ids}):
      await infra.call('env.apply_event',{expected_version:version,event:{operation:'seatline.inventory_changed',
        event_id:'taken',at:snapshot.virtual_now,payload:{inventory_id:'other-sale',show_id,seat_ids,active:true,source_ref:'box-office'}}});
    assert.equal(result.status,'committed',result.message);
    await click(hold);
    await page.locator('#status.error').waitFor();
    const seats=await page.locator('.seat.selected').evaluateAll(nodes=>nodes.map(n=>n.dataset.seat));
    const message=await status.innerText(),disabled=await seat(pair[0]).isDisabled();
    record(2,source,{seats,message,disabled,reviewDisabled:await button(hold).isDisabled()});
    await shot('conflict-'+source);
    assert.deepEqual(seats,[pair[1]]);
    assert.ok(disabled&&await button(hold).isDisabled());
    assert.match(message,/P1-7/);assert.match(message,/P1-8/);
    await seat('seat-p1-9').click();
    await click(hold);await dialog.waitFor();
    assert.deepEqual((await read()).previews.at(-1).seat_ids,[pair[1],'seat-p1-9']);
  }
  async function oldErrors(){
    await load(1280);
    async function disconnect(){
      await page.context().setOffline(true);
      await click('Refresh');
      await page.locator('#status.error').waitFor();
      const error=await status.textContent();
      assert.match(error,/connection/);
      await page.context().setOffline(false);
      return error;
    }
    async function check(name,perform){
      const error=await disconnect();
      await perform();
      record(1,name,{error,after:await status.textContent()});
    }
    await click('Transfers');
    await check('Refresh',()=>click('Refresh'));
    await shot('refresh-online');
    await click('Discover');await choose();await click(hold);await click('Close');
    await check('Release hold',()=>click('Release hold'));
    assert.equal((await read()).holds.at(-1).display_status,'released');
    await click('My tickets');await click('Transfer',page.locator('[data-ticket="ticket-a12"]'));
    await page.getByLabel('Transfer recipient').selectOption('recipient-alex');
    await click('Review transfer');await page.waitForTimeout(900);await click('Send invitation');
    await button('Cancel invitation').waitFor();
    await page.context().setOffline(true);
    await page.locator('#status.error').waitFor();
    const error=await status.textContent();
    assert.match(error,/Unable to update/);
    await shot('poll-offline');
    await page.context().setOffline(false);
    const online=await page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON().name==='seatline.workspace.get');
    await online.finished();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    record(1,'Poll with unchanged data',{error,after:await status.textContent()});
    await shot('poll-online');
    await check('Cancel invitation',()=>click('Cancel invitation'));
    assert.equal((await read()).transfers.at(-1).display_status,'cancelled');
    for(const c of checks.filter(c=>c.item===1))assert.equal(c.after,'',c.name);
  }
  async function lists(width){
    await load(width,'history');
    const y=()=>page.evaluate(()=>scrollY);
    for(const [name,type,count] of [['My tickets','order',9],['Refunds','refund',3]]){
      await click(name);
      const cards=page.locator('[data-'+type+']');
      assert.equal(await cards.count(),count);
      const last=cards.last().locator('button.text-button').first();
      await last.evaluate(node=>node.scrollIntoView({block:'center'}));
      const before=await y();
      assert.ok(before>0,name+' should scroll');
      await last.click();await idle();
      assert.equal(await cards.count(),1);
      const detail=await y();
      await page.goBack();
      await cards.nth(count-1).waitFor();await idle();
      const back=await y();
      await shot(type+'-'+width+'-back');
      await page.goForward();await page.waitForFunction(selector=>document.querySelectorAll(selector).length===1,'[data-'+type+']');
      await idle();
      await page.goBack();await cards.nth(count-1).waitFor();await idle();
      record(3,name,{...page.viewportSize(),count,before,detail,back,again:await y()});
    }
  }
  try{
    await infra.initialize();await reader.initialize();base=(await snap()).snapshot;
    await page.goto(host.accessUrl);await page.locator('.event-list').waitFor();
    if(!process.argv[2]||process.argv[2]==='4'){
      for(const fault of ['read','reply','reload','before'])await purchase(fault);
    }
    if(!process.argv[2]||process.argv[2]==='2'){
      for(const source of ['inventory','hold'])await conflict(source);
    }
    if(!process.argv[2]||process.argv[2]==='1'){
      await oldErrors();
    }
    if(!process.argv[2]||process.argv[2]==='3'){
      for(const width of [1280,390])await lists(width);
      for(const c of checks.filter(c=>c.item===3)){
        assert.equal(c.detail,0);
        assert.equal(c.before,c.back);assert.equal(c.before,c.again);
      }
    }
    assert.deepEqual(errors,[]);
    if(!process.argv[2])fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({
      app_sha256:require('../examples/trace.cjs').create('recovery').metadata.app_sha256,
      browser:browser.version(),errors,checks},null,2)+'\n');
  }catch(e){
    console.error(errors,(await page.locator('body').innerText()).slice(-430));
    await page.screenshot({path:path.join(out,'failure.png')});throw e;
  }finally{
    await browser.close();await reader.close();await infra.close();await host.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
