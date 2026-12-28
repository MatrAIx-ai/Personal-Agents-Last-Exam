'use strict';
// Run against the public Web Host. Only the separate infra client sets up a
// scene or delivers a decision. Read receipts come from a second Agent client.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {packageDir,runtimeDirectory,artifactDirectory}=require('../support/runtime.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const runtime=runtimeDirectory(),{Client}=require(path.join(runtime,'client.cjs'));
const out=path.join(artifactDirectory,'review'),registry=path.join(packageDir,'registry.json');
const run='review',stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'seatline-review-'));
const initial=require('../fixtures/clock.json').initial_time;
const sizes={phone:{width:390,height:844},large:{width:430,height:932},desktop:{width:1280,height:720}};
const checks=[],errors=[],pair=['seat-p1-7','seat-p1-8'];
function record(item,check,observed){
  console.log('PASS',item,check);
  checks.push({item,check,observed});
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'seatline',registry,run,stateDir});
  const infra=new Client('seatline','infra',run,stateDir,'setup',{registry});
  const agent=new Client('seatline','agent',run,stateDir,'independent',{registry});
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL,headless:true});
  const page=await browser.newPage({viewport:sizes.phone});
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  const snap=()=>infra.call('env.snapshot');
  const read=async(name,args={})=>{
    const result=await agent.call('seatline.'+name,args);
    assert.equal(result.status,'ok',result.message);
    return result;
  };
  const workspace=async()=>(await read('workspace.get')).workspace;
  let seq=0,base;
  const send=async(name,args)=>{
    const result=await agent.call('seatline.'+name,{...args,expected_version:(await snap()).version,request_id:'external-'+ ++seq});
    assert.equal(result.status,'committed',result.message);
    return result;
  };
  async function event(op,payload){
    const s=await snap();
    const result=await infra.call('env.apply_event',{expected_version:s.version,event:{
      event_id:'event-'+ ++seq,at:s.snapshot.virtual_now,operation:'seatline.'+op,payload:{...payload,source_ref:'review'}}});
    assert.equal(result.status,'committed',result.message);
  }
  async function advance(when){
    const s=await snap();
    const virtual_now=when||new Date(Date.parse(s.snapshot.virtual_now)+60000).toISOString();
    const result=await infra.call('env.advance_time',{expected_version:s.version,virtual_now,request_id:'clock-'+ ++seq});
    assert.equal(result.status,'committed',result.message);
  }
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
  const idle=()=>page.waitForFunction(()=>!document.querySelector('main[aria-busy]'));
  const click=async(name,scope)=>{
    // Deliberate confirmations are separate taps. doublePress below bypasses this helper.
    if(['Confirm purchase','Send invitation','Request refund','Cancel invitation','Cancel return request'].includes(name)
      ||(name==='Request return'&&scope===dialog))await page.waitForTimeout(900);
    await button(name,scope).click();await idle();
  };
  const dialog=page.getByRole('dialog'),status=page.locator('#status'),main=page.locator('main');
  const card=id=>page.locator('[data-show="'+id+'"]');
  const ticket=id=>page.locator('[data-ticket="ticket-'+id+'"]');
  const seat=id=>page.locator('[data-seat="'+id+'"]');
  const select=async(...ids)=>{for(const id of ids)await seat(id).click();};
  const open=async id=>{await card(id).locator('button').click();await page.locator('.seat-map').waitFor();await idle();};
  const hold='Hold and review selected seats';
  const quantity=page.getByLabel('Ticket quantity'),age=id=>page.getByLabel('Age for '+id);
  const programme=page.getByRole('checkbox',{name:/Printed programme/});
  const atTop=async()=>assert.equal(await page.evaluate(()=>scrollY),0);
  const visible=async node=>assert.ok(await node.evaluate(e=>{
    const b=e.getBoundingClientRect();return b.width>0&&b.top>=0&&b.left>=0&&b.bottom<=innerHeight&&b.right<=innerWidth;
  }),await node.innerText());
  const focused=async node=>assert.ok(await node.evaluate(e=>e===document.activeElement),'focus: '+await node.innerText());
  const shot=async(name,locator=page)=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
    await locator.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  };
  async function load(fixture='minimal',size='phone'){
    await page.goto('about:blank');await page.setViewportSize(sizes[size]);
    const scene=typeof fixture==='string'?{data:require('../fixtures/'+fixture+'.json')}:fixture;
    if(typeof fixture==='string'){
      scene.bundle=structuredClone(base.resources.bundle);
      scene.bundle.dataset.expected_counts.records=require('../plugin.cjs').objects(scene.data).length;
    }
    const result=await infra.call('env.load_seed',{request_id:'seed-'+ ++seq,expected_version:(await snap()).version,
      virtual_now:initial,binding:base.binding,...scene});
    assert.equal(result.status,'ready',result.message);
    await page.goto(new URL(host.accessUrl).origin);
    await page.locator('.event-list').waitFor();
  }
  async function invite(id='a12',recipient='recipient-alex'){
    await click('My tickets');await click('Transfer',ticket(id));
    await page.getByLabel('Transfer recipient').selectOption(recipient);
    await click('Review transfer');await click('Send invitation');
  }
  async function pay(r){
    for(const stage of ['approved','processing','paid'])
      await event('refund_'+stage,{target:{id:r.id},payment_ref:r.payment_ref,amount_cents:r.amount_cents});
  }
  async function doublePress(control,expected){
    await page.waitForTimeout(900);await control.scrollIntoViewIfNeeded();
    const confirm=expected==='Confirm purchase';
    if(confirm)await control.evaluate(e=>scrollBy(0,e.getBoundingClientRect().top+e.offsetHeight/2-725));
    const b=await control.boundingBox(),x=confirm?215:120,y=confirm?725:b.y+b.height-2;
    assert.ok(y>b.y&&y<b.y+b.height);
    const start=Date.now();
    await page.mouse.click(x,y);
    await page.waitForTimeout(Math.max(0,600-(Date.now()-start)));
    const under=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.textContent,[x,y]);
    const delay=Date.now()-start;
    await page.mouse.click(x,y);
    await idle();
    // On a slow host the original control may still be present at 600 ms.
    // Repeat against the same coordinates after the new screen actually opens.
    const openedAt=Date.now();
    const exposed=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.textContent,[x,y]);
    assert.equal(exposed,expected,JSON.stringify({x,y,b,exposed}));
    if(under!==expected){
      await page.waitForTimeout(Math.max(0,600-(Date.now()-openedAt)));await page.mouse.click(x,y);await idle();
    }
    return {x,y,delay,under,exposed};
  }
  try{
    await infra.initialize();await agent.initialize();base=(await snap()).snapshot;
    await page.goto(host.accessUrl);await page.locator('.event-list').waitFor();
    await open('flute');
    for(let i=0;i<2;i++){
      await select(...pair);await click(hold);await click('Close');await click('Release hold');
      assert.equal(await page.locator('.hold-note').count(),0);
    }
    const holds=(await workspace()).holds.map(h=>h.display_status);
    assert.deepEqual(holds,['released','released']);
    for(let i=0;i<2;i++){await invite();await click('Cancel invitation');}
    const cancelled=(await read('transfers.list')).transfers.map(t=>t.display_status);
    assert.deepEqual(cancelled,['cancelled','cancelled']);
    await invite();
    const latest=(await workspace()).transfers.at(-1);
    await event('transfer_accepted',{target:{id:latest.id},recipient_id:latest.recipient_id});
    for(let i=0;i<2;i++){
      await click('My tickets');await click('Request return',ticket('a12'));await click('Request return',dialog);
      await click('My tickets');assert.equal(await button('Request return').count(),0);
      await click('Transfers');await click('Cancel return request');
    }
    const returns=(await read('transfers.list')).transfers.filter(t=>t.kind==='return').map(t=>t.display_status);
    assert.deepEqual(returns,['cancelled','cancelled']);
    const holder=(await read('tickets.get',{id:'ticket-a12'})).ticket.holder_id;
    assert.equal(holder,'person-alex');
    record(16,'Pending return has one withdrawal control and no second request',{returns,holder});
    for(let i=0;i<2;i++){
      await click('Discover');await open('max-moritz');await select(...pair);await click(hold);
      await click('Confirm purchase');await atTop();
      if(!i)for(const id of (await workspace()).tickets.slice(-2).map(t=>t.id)){
        await click('Refund',page.locator('[data-ticket="'+id+'"]'));await click('Request refund');
        await pay((await workspace()).refunds.at(-1));await click('My tickets');
      }
    }
    const repeat=await workspace(),ledger=repeat.transactions.filter(t=>t.currency==='EUR').map(t=>[t.kind,t.amount_cents]);
    assert.deepEqual(ledger,[['charge',22000],['refund',10500],['refund',10500],['charge',22000]]);
    assert.equal(repeat.eur_balance_cents,67000);
    assert.equal(Date.parse((await snap()).snapshot.virtual_now),Date.parse(initial));
    record(1,'Four repeated workflows at one virtual instant',{holds,cancelled,returns,holder,ledger,balance:repeat.eur_balance_cents});

    await click('My tickets');
    await ticket('a11').evaluate(e=>e.scrollIntoView({block:'center'}));
    const fromY=await page.evaluate(()=>scrollY);
    assert.ok(fromY>500);
    await advance();await click('Refund',ticket('a11'));await click('Request refund');await atTop();
    record(8,'Request a refund from the bottom order',{fromY,toY:await page.evaluate(()=>scrollY)});

    await load('minimal','large');
    await invite();
    await click('My tickets');
    assert.equal(await button('Refund',ticket('a12')).count(),0);
    await click('Transfer',ticket('a11'));
    await page.getByLabel('Transfer recipient').selectOption('recipient-jo');
    await advance();await click('Review transfer');
    assert.match(await dialog.innerText(),/Jo Park/);
    await advance();
    const sendTap=await doublePress(button('Send invitation'),'Cancel invitation');
    const invitations=(await read('transfers.list')).transfers.map(t=>[t.recipient_id,t.display_status]);
    assert.deepEqual(invitations,[['recipient-alex','pending'],['recipient-jo','pending']]);
    await shot('invitations');
    await click('Discover');await open('flute');await select(...pair);await advance();
    const holdTap=await doublePress(button(hold),'Confirm purchase');
    await dialog.waitFor();assert.equal((await workspace()).orders.length,1);
    record(2,'430 × 932, repeat the same pointer coordinates after 600 ms',{sendTap,holdTap,invitations,newOrders:0});
    await click('Close');await programme.check();await focused(programme);
    await click('Review held seats');
    assert.match(await dialog.innerText(),/Printed programme.*€6.00.*€240.00/s);
    await shot('programme');await advance();await click('Confirm purchase');
    await atTop();await page.waitForTimeout(2350);await visible(status);
    const purchased=(await workspace()).orders.at(-1);
    assert.equal(purchased.extras_cents,600);assert.equal(purchased.total_cents,24000);
    record(4,'Printed programme checked after closing the first preview',{extras:purchased.extras,total:purchased.total_cents});
    const confirmation=await status.innerText();
    assert.match(confirmation,/Order confirmed/);await shot('confirmation');
    await advance();
    await click('Refund',page.locator('[data-order="'+purchased.id+'"] [data-ticket]').first());
    await advance();await click('Request refund');await atTop();
    assert.equal((await workspace()).refunds.at(-1).amount_cents,11200);
    record(3,'One-minute clock changes before hold, purchase, recipient review, send and refund commit',
      {invitations,purchase:purchased.total_cents,refund:11200});

    // Keep the first poll in flight while the user opens a ticket. Observe
    // mutations to the content area, excluding the separate dialog.
    await page.route('**/api/call',async route=>{
      if(route.request().postDataJSON().name==='seatline.workspace.get')await page.waitForTimeout(350);
      await route.continue();
    });
    const focusResults=[];
    for(const name of ['Refunds','Transfers','My tickets']){
      await click(name);await click('Refresh');await focused(button('Refresh'));
      const control=name==='My tickets'?button('View ticket',ticket('a11')):name==='Transfers'?
        button('Cancel invitation').first():page.locator('[data-refund] button').first();
      await control.focus();
      await page.evaluate(()=>{
        window.redraws=0;
        new MutationObserver(()=>window.redraws++).observe(document.querySelector('main'),{childList:true});
      });
      const poll=()=>page.waitForRequest(r=>r.url().endsWith('/api/call')&&r.postDataJSON().name==='seatline.workspace.get');
      await poll();await page.waitForTimeout(650);
      await focused(control);assert.ok(await control.isEnabled());
      let opened=0;
      if(name==='My tickets'){
        await poll();
        for(let i=0;i<24;i++){
          await control.click();await dialog.waitFor();assert.match(await dialog.innerText(),/Ready for entry/);
          opened++;await click('Close');
        }
        assert.equal(opened,24);
      }
      const redraws=await page.evaluate(()=>window.redraws);
      assert.equal(redraws,0);
      focusResults.push({name,redraws,opened});
    }
    await page.unroute('**/api/call');
    record(7,'Refresh, Browse and programme keep focus. Pending pages survive slow reads.',focusResults);
    await event('mandate_revoked',{mandate_id:'mandate-eur'});
    await click('Refresh');
    await click('Refund',page.locator('[data-order="'+purchased.id+'"] [data-ticket]').last());
    await page.waitForTimeout(2250);await visible(status);
    const refusal=await status.innerText();
    assert.match(refusal,/permission.*withdrawn/);assert.doesNotMatch(refusal,/trusted|mandate/i);
    record(8,'Confirmation and refusal survive polling. Refund scrolls to top.',{confirmation,refusal,refundScrollY:0});
    await shot('refusal');record(16,'Withdrawn permission in plain language',refusal);

    await load();
    await visible(button('Refresh'));
    const search=page.getByRole('searchbox');
    for(const query of ['  VOLKSOPER   Wien ','  hong kong  CITY HALL ']){
      await search.fill(query);
      const ids=await page.locator('[data-show]').evaluateAll(nodes=>nodes.map(n=>n.dataset.show));
      const tool=(await read('events.search',{query})).shows.filter(s=>Date.parse(s.starts_at)>Date.parse(initial));
      assert.deepEqual(ids,tool.map(s=>s.id));assert.ok(ids.length);
      record(16,'Venue results match after case and whitespace normalization',{query,ids});
    }
    await search.fill('');
    const browse=page.getByLabel('Browse',{exact:true});
    await browse.focus();await browse.selectOption('Past');await focused(browse);
    const target=page.locator('[data-show]').nth(30);
    await target.evaluate(node=>node.scrollIntoView({block:'center'}));
    const ys=[await page.evaluate(()=>scrollY)];
    assert.ok(ys[0]>3000);
    for(const back of ['Back','All events']){
      await target.locator('button').click();await page.locator('.seat-map').waitFor();
      if(back==='Back'){await page.goBack();await target.waitFor();await idle();}
      else await click('‹ All events');
      ys.push(await page.evaluate(()=>scrollY));
      assert.ok(Math.abs(ys.at(-1)-ys[0])<=2,JSON.stringify(ys));
    }
    record(10,'Past card 31, Back, then All events',{scrollY:ys});
    await browse.selectOption('Upcoming');
    await open('chicago');
    await select(pair[0]);await age('P1-7').fill('34');await select(pair[1]);
    assert.equal(await age('P1-7').inputValue(),'34');
    await age('P1-8').fill('40');await quantity.selectOption('1');await quantity.selectOption('2');
    await select(pair[1]);
    assert.equal(await age('P1-7').inputValue(),'34');assert.equal(await age('P1-8').inputValue(),'');
    await click('‹ All events');await page.goBack();await age('P1-7').waitFor();
    assert.equal(await age('P1-7').inputValue(),'34');
    assert.equal(await page.locator('.seat.selected').count(),2);
    record(6,'Keep ages by seat across quantity changes and All events → Back',
      {kept:await age('P1-7').inputValue(),removed:await age('P1-8').inputValue(),selected:2});
    await page.context().setOffline(true);
    await click('My tickets');await page.locator('#status.error').waitFor();
    const offline=await status.innerText();assert.match(offline,/connection/);assert.doesNotMatch(offline,/fetch/i);
    await page.context().setOffline(false);
    assert.match(page.url(),/#\/event\/chicago$/);
    await select(pair[1]);assert.equal(await age('P1-7').inputValue(),'34');
    assert.equal(await page.locator('.seat.selected').count(),1);
    await select(pair[1]);assert.match(page.url(),/#\/event\/chicago$/);
    record(9,'Offline My tickets, reconnect and toggle a seat',{hash:new URL(page.url()).hash,seats:2});
    record(11,'Connection error',offline);
    for(const ageText of ['','130','34.5']){
      await age('P1-7').fill(ageText);await age('P1-8').fill(ageText);await click(hold);
      await visible(status);assert.match(await status.innerText(),/16 to 120 in whole years/);
      if(!ageText)await shot('ages');
    }
    assert.equal((await workspace()).holds.length,0);
    record(16,'Reject missing, 130 and 34.5 before holding seats',await status.innerText());
    record(8,'Visible age warning next to input',await status.innerText());
    const {hold:external}=await send('holds.create',{show_id:'chicago',seat_ids:pair});
    await page.reload();await page.locator('.hold-note').waitFor();
    await age('P1-7').fill('34');await age('P1-8').fill('22');await shot('held-ages',page.locator('.hold-note'));
    await click('Review held seats');assert.match(await dialog.innerText(),/34, 22/);
    await click('Close');await page.reload();await age('P1-7').waitFor();
    assert.equal(await age('P1-7').inputValue(),'34');await click('Review held seats');
    await click('Confirm purchase');
    const order=(await workspace()).orders.at(-1);
    assert.deepEqual(order.attendee_ages,[34,22]);assert.deepEqual(order.seat_ids,external.seat_ids);
    record(5,'MCP hold, reload, enter ages, reload the held review and buy',
      {seats:order.seat_ids,ages:order.attendee_ages});

    await click('Discover');await open('chicago');
    await quantity.selectOption('1');await select('seat-p1-9');await age('P1-9').fill('26');
    await page.route('**/api/call',route=>route.request().postDataJSON().name==='seatline.purchases.preview'
      ?route.abort('failed'):route.continue());
    await click(hold);await page.locator('#status.error').waitFor();
    await page.unroute('**/api/call');await page.reload();await age('P1-9').waitFor();
    await age('P1-9').fill('26');await click('Review held seats');
    assert.match(await dialog.innerText(),/Attendee ages\s+26/);
    record(5,'Connection lost between hold and preview, then reload',{age:26,seat:'P1-9'});

    // States and dates
    await load('postponed');
    const current=card('show-winter'),panel=page.locator('.discovery-order');
    async function closed(label){
      assert.match(await current.innerText(),label);
      assert.doesNotMatch(await current.innerText(),/See tickets|From |HK\$|Dec 5/i);
      assert.match(await panel.innerText(),label);
      assert.match(await panel.innerText(),/1 ticket\b/);
      assert.doesNotMatch(await page.locator('.hero').innerText(),/Ceremony/);
      assert.equal(await button('View event',current).count(),1);
      record(12,'Closed event and current holder count',{card:await current.innerText(),panel:await panel.innerText()});
    }
    await closed(/postponed/i);await shot('postponed',current);
    await event('show_changed',{show_id:'show-winter',status:'venue_changed',venue_notice:'Use the new hall after ticket replacement.'});
    await click('Refresh');await closed(/venue changed/i);
    await click('My tickets');
    const notice=page.locator('.wallet-order > p');
    const padded=async node=>{
      const padding=await node.evaluate(el=>[parseFloat(getComputedStyle(el).paddingLeft),parseFloat(getComputedStyle(el).paddingRight)]);
      assert.deepEqual(padding,[16,16]);return padding;
    };
    const venuePadding=await padded(notice);await shot('new-hall',page.locator('.wallet-order'));
    await event('show_changed',{show_id:'show-winter',status:'cancelled'});
    await click('Discover');await closed(/cancelled/i);await click('My tickets');
    assert.equal(await ticket('a11').locator('.pill').textContent(),'Cancelled');
    assert.equal(await button('Request return').count(),0);
    await click('View ticket',ticket('a11'));
    assert.match(await dialog.innerText(),/Event cancelled/);await click('Close');
    await load();
    const filterDate=page.getByLabel('Date',{exact:true});
    await filterDate.selectOption('2026-12-05');assert.equal(await page.locator('[data-show]').count(),1);
    await invite();
    const outgoing=(await workspace()).transfers.at(-1);
    await event('transfer_accepted',{target:{id:outgoing.id},recipient_id:outgoing.recipient_id});
    await click('Discover');await advance('2026-12-08T20:00:00+08:00');await click('Refresh');
    assert.equal(await filterDate.inputValue(),'all');assert.equal(await page.locator('[data-show]').count(),5);
    record(16,'Selected date expires during refresh',{value:await filterDate.inputValue(),events:5});
    await click('My tickets');assert.equal(await button('Request return').count(),0);
    assert.equal(await button('Refund').count(),0);
    assert.equal(await ticket('a11').locator('.pill').textContent(),'Past event');
    await shot('past-wallet');await click('View ticket',ticket('a11'));
    assert.match(await dialog.innerText(),/Past event/);assert.doesNotMatch(await dialog.innerText(),/Ready for entry/);
    record(13,'Cancelled and three days past. No return action or entry claim.',{cancelled:'Event cancelled',past:await dialog.innerText()});

    await load('history');
    await click('Activity');
    const dates=(await page.locator('.activity-item small').allTextContents()).filter(s=>s.includes('Oct 22'));
    for(const year of ['2025','2026'])assert.ok(dates.some(d=>d.includes(year)));
    await invite();const when=await page.locator('[data-transfer] .small').innerText();
    assert.match(when,/2026/);
    record(14,'Activity and transfer timestamps',{dates,when});
    await click('My tickets');
    assert.equal(await button('Refund',ticket('a12')).count(),0);
    await click('Transfers');await click('Cancel invitation');
    await event('show_changed',{show_id:'show-winter',refund_fees:true});
    await click('My tickets');await click('Refund',ticket('a12'));await advance();
    await click('Request refund');await atTop();
    const r=(await workspace()).refunds.at(-1);
    assert.equal(r.amount_cents,59500);
    const refund=page.locator('[data-refund="'+r.id+'"]');
    const line=async node=>{
      const rows=await node.evaluate(e=>{
        const range=document.createRange();range.selectNodeContents(e.lastChild);
        return range.getClientRects().length;
      });assert.equal(rows,1,await node.innerText());
    };
    await line(refund.locator('.refund-amount'));
    await event('refund_rejected',{target:{id:r.id},payment_ref:r.payment_ref,amount_cents:r.amount_cents});
    await click('Refresh');
    const step=refund.locator('[aria-current="step"]');
    assert.match(await step.innerText(),/Rejected/);
    assert.equal(await refund.locator('.refund-steps .done').count(),1);
    await shot('rejected-refund',refund);
    record(16,'Pending invitation blocks refunds. Rejected is the current final step.',await step.textContent());
    await click('My tickets');await click('Refund',ticket('a12'));await click('Request refund');
    const again=(await workspace()).refunds.at(-1);await pay(again);
    await click('Discover');assert.match(await panel.innerText(),/1 ticket\b/);
    record(12,'Exclude the paid refund from Your tickets',await panel.innerText());
    await open('flute');
    for(const item of await page.locator('.legend span').all())await line(item);
    await shot('legend',page.locator('.legend'));
    await select(...pair);await programme.check();await click(hold);await click('Confirm purchase');
    const extras=page.locator('.wallet-order > .summary-row').first();
    const extraPadding=await padded(extras);await shot('wallet-programme',page.locator('.wallet-order').first());
    record(15,'390 px amount and legend text each on one line, wallet padding on both sides',
      {amount:'HK$595.00',venuePadding,extraPadding});

    await load(require('../examples/matinee.cjs')());
    await open('jun19-matinee');
    const face=page.locator('.event-heading p').last();
    const oldPrice=await face.innerText();
    assert.match(oldPrice,/Face value \$90\.00 ·/);
    await event('price_changed',{show_id:'jun19-matinee',section:'Orchestra',face_cents:9600,fee_cents:500});
    await click('Refresh');assert.match(await face.innerText(),/Face value \$96\.00 ·/);
    assert.match(await seat('E4').getAttribute('aria-label'),/101.00/);
    record(16,'Single price and fee-inclusive seat update',{before:oldPrice,after:await face.innerText()});

    // Drop a reply *after* Web Host committed the write. Repeating the same
    // click must replay the receipt, even when the original answer never arrived.
    await load('minimal','desktop');
    const replays=[];
    async function loseReply(op,retry){
      const requests=[];
      await page.route('**/api/call',async route=>{
        const data=route.request().postDataJSON();
        if(data.name!=='seatline.'+op)return route.continue();
        requests.push(data.arguments);
        const response=await route.fetch();
        const payload=await response.json();
        assert.equal(payload.status,'committed');
        if(requests.length===1)return route.abort('failed');
        assert.ok(payload.duplicate);
        await route.fulfill({response});
      });
      await retry();
      const error=await (await dialog.isVisible()?dialog.locator('.form-error'):status).innerText();
      assert.match(error,/connection/);await retry();await page.unroute('**/api/call');
      assert.equal(requests.length,2);assert.deepEqual(requests[0],requests[1]);
      replays.push(op);
    }
    await page.route('**/api/call',route=>route.request().postDataJSON().name==='seatline.maps.get'
      ?route.abort('failed'):route.continue());
    await card('show-winter').locator('button').click();await idle();await page.locator('#status.error').waitFor();
    assert.match(page.url(),/#\/discover$/);assert.equal(await page.locator('[data-show]').count(),6);
    await page.unroute('**/api/call');
    record(9,'Failed map fetch stays on Discover',{cards:6});
    await open('show-winter');await select('seat-b11','seat-b12');
    await loseReply('holds.create',()=>click(hold));
    await loseReply('purchases.confirm',()=>click('Confirm purchase'));
    await click('Transfer',ticket('a12'));await click('Review transfer');
    await loseReply('transfers.send',()=>click('Send invitation'));
    await loseReply('transfers.cancel',()=>click('Cancel invitation'));
    await click('My tickets');await click('Refund',ticket('a12'));
    await loseReply('refunds.request',()=>click('Request refund'));
    const final=await workspace();
    assert.equal(final.holds.length,1);assert.equal(final.orders.length,2);assert.equal(final.transactions.length,2);
    assert.deepEqual(final.transfers.map(t=>t.status),['cancelled']);assert.equal(final.refunds.length,1);
    record(11,'Lost replies replay the original request once per action',{replays,newCharges:1,invitations:1,refunds:1});
    assert.deepEqual(errors,[]);
    assert.deepEqual([...new Set(checks.map(c=>c.item))].sort((a,b)=>a-b),Array.from({length:16},(_,i)=>i+1));
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({
      app_sha256:require('../examples/trace.cjs').create('review').metadata.app_sha256,browser:browser.version(),viewports:sizes,errors,checks:checks.sort((a,b)=>a.item-b.item)
    },null,2)+'\n');
  }catch(e){
    console.error(errors,(await page.locator('body').innerText()).slice(-450));
    await page.screenshot({path:path.join(out,'failure.png')});throw e;
  }finally{
    await browser.close();await agent.close();await infra.close();await host.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
