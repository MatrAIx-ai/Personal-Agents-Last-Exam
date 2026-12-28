'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {packageDir,runtimeDirectory,artifactDirectory}=require('../support/runtime.cjs');
const runtime=runtimeDirectory();
async function run(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'seatline-browser-')),registry=path.join(packageDir,'registry.json'),host=await require(path.join(runtime,'web/server.cjs')).start({app:'seatline',registry,run:'browser',stateDir:dir}),{Client}=require(path.join(runtime,'client.cjs')),infra=new Client('seatline','infra','browser',dir,'seatline-browser',{registry});await infra.initialize();const reader=new Client('seatline','agent','browser',dir,'seatline-independent-read',{registry});await reader.initialize();const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL}),page=await browser.newPage({viewport:{width:1280,height:720}}),out=path.join(artifactDirectory,'seatline-browser'),trace=require('../examples/trace.cjs').create('browser-end-to-end'),checks=[],errors=[];trace.watch(host.client,'browser-agent');trace.watch(infra,'seatline-infra');trace.watch(reader,'independent-agent-read');fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const snap=()=>infra.call('env.snapshot');
 async function checked(name,expected,observed){checks.push(name);trace.step(name,expected,observed);}
 async function shot(name){await page.waitForFunction(()=>!document.querySelector('main[aria-busy]'));if(process.env.LAYOUT_CAPTURE)await require("./layout.cjs")(page,name);await page.screenshot({path:path.join(out,name+'.png'),fullPage:page.viewportSize().width<600});}
 async function nav(name){await page.getByRole('button',{name,exact:true}).click();await page.locator('main[aria-busy]').waitFor({state:'detached'});}
 async function event(op,payload,id){const s=await snap(),r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:id,at:s.snapshot.virtual_now,operation:'seatline.'+op,payload:{source_ref:'trusted-browser-fixture',...payload}}});assert.equal(r.status,'committed',JSON.stringify(r));return r;}
 async function send(){await nav('My tickets');await page.locator('[data-ticket="ticket-a12"]').getByRole('button',{name:'Transfer',exact:true}).click();await shot('transfer-recipient');await page.getByRole('button',{name:'Review transfer',exact:true}).click();await page.getByRole('heading',{name:'Review your transfer'}).waitFor();await shot('transfer-confirm');await page.getByRole('button',{name:'Send invitation',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});}
 try{
  await snap();await page.goto(host.accessUrl);await page.getByRole('heading',{name:'Find live events'}).waitFor();assert.equal(await page.locator('[data-show]').count(),6);await shot('01-discover');await page.getByRole('searchbox',{name:'Search events'}).fill('nothing matches');await page.getByText('No events match these filters.').waitFor();await shot('discovery-empty');await page.getByRole('searchbox',{name:'Search events'}).fill('Chicago');assert.equal(await page.locator('[data-show]').count(),1);await page.getByRole('searchbox',{name:'Search events'}).fill('');await checked('Event search and original styled discovery page',{shows:6,filtered:1},{shows:6,filtered:1});
  await page.getByRole('button',{name:'Explore A Ceremony of Harp & Carols'}).click();await page.getByRole('heading',{name:'A Ceremony of Harp & Carols',level:1,exact:true}).waitFor();await page.waitForFunction(()=>document.querySelector('.seat-map img')?.naturalWidth===862);assert.equal(await page.locator('.seat').count(),48);assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('.seat')].map(b=>b.getBoundingClientRect().x+','+b.getBoundingClientRect().y)).size),48);await shot('02-seat-map');
  const eventURL=page.url();assert.match(eventURL,/#.event.show-winter$/);
  await page.reload();await page.locator('.seat-map').waitFor();
  await page.goBack();await page.locator('[data-show]').first().waitFor();
  await page.goForward();await page.locator('.seat-map').waitFor();assert.equal(page.url(),eventURL);
  await page.getByLabel('Ticket quantity').selectOption('1');
  await page.locator('[data-seat="seat-b11"]').click();
  assert.ok(await page.locator('[data-seat="seat-b12"]').isDisabled());
  assert.ok(await page.getByRole('button',{name:'Hold and review selected seats'}).isEnabled());
  await shot('quantity-limit');
  await page.locator('[data-seat="seat-b11"]').click();
  await page.getByLabel('Ticket quantity').selectOption('2');
  await checked('Reload, Back, Forward and one-seat limit',{limit:1},{limit:1});
  await checked('Actual JPEG map and 48 unique clickable controls',{jpeg_width:862,seats:48},{jpeg_width:862,seats:48});
  await page.getByRole('button',{name:'Seat B11, available, HK$595.00',exact:true}).click();await page.getByRole('combobox',{name:'Maximum ticket price'}).selectOption('24500');assert.equal(await page.getByRole('button',{name:'Seat B12, available, HK$595.00',exact:true}).isDisabled(),true);await page.getByRole('combobox',{name:'Maximum ticket price'}).selectOption('all');await page.getByRole('button',{name:'Seat BA12, available, HK$245.00',exact:true}).click();await shot('selected-tiers');assert.deepEqual(await page.locator('.checkout-card .summary-row strong').allTextContents(),['HK$820.00','HK$20.00','HK$840.00']);await page.getByRole('button',{name:'Hold and review selected seats'}).click();await page.getByRole('heading',{name:'Review your purchase'}).waitFor();assert.ok((await page.getByRole('dialog').innerText()).includes('HK$840.00'));assert.equal(await page.getByRole('dialog').getByText('null',{exact:true}).count(),0);await shot('03-checkout-preview');
  assert.match(page.url(),/#.review.preview-/);
  const versionBefore=(await snap()).version;
  await page.reload();await page.getByRole('heading',{name:'Review your purchase'}).waitFor();
  assert.deepEqual((await snap()).version,versionBefore);
  await checked('Default mixed-tier inventory and frozen checkout agree on each ticket and fee',{total_cents:84000,fees_cents:2000},{preview:(await snap()).snapshot.data.previews.at(-1)});
  await page.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('main').getByText('5:00 remaining',{exact:true}).waitFor();await shot('held-countdown');await page.getByRole('button',{name:'Review held seats',exact:true}).click();await page.getByRole('heading',{name:'Review your purchase'}).waitFor();assert.equal((await snap()).snapshot.data.previews.length,1);await checked('Closing checkout and reviewing the hold reuses its immutable preview',{previews:1},{preview_id:(await snap()).snapshot.data.previews[0].id});
  await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});let s=await snap();assert.equal(s.snapshot.data.orders.length,2);assert.equal(s.snapshot.data.transactions.filter(t=>t.kind==='charge').length,2);const order=s.snapshot.data.orders.at(-1);await page.getByText(/Order confirmed · SL-/).waitFor();await shot('order-confirmation');assert.ok(s.snapshot.data.tickets.filter(t=>t.order_id===order.id).every(t=>t.status==='pending_delivery'));await checked('Browser purchase commits one exact charge and pending tickets',{orders:2,charges:2,delivery:'pending'},{version:s.version,order_id:order.id,balance_cents:s.snapshot.data.balance_cents});
  await page.reload();await page.getByRole('heading',{name:'My tickets'}).waitFor();await nav('My tickets');await page.locator('[data-ticket]').first().waitFor();assert.equal(await page.locator('[data-ticket]').count(),4);const persistedOrder=await reader.call('seatline.orders.get',{id:order.id});assert.equal(persistedOrder.order.total_cents,84000);assert.deepEqual(persistedOrder.order.seat_ids,order.seat_ids);await shot('order-after-reload');await require('../examples/actor.cjs').tick(infra);await nav('Refresh');s=await snap();assert.ok(s.snapshot.data.tickets.filter(t=>t.order_id===order.id).every(t=>t.status==='active'));await shot('04-wallet');
  await page.locator('[data-order="'+order.id+'"] .wallet-order-meta button').click();
  await page.waitForURL('**/#/order/'+order.id);await page.reload();await page.locator('[data-order]').first().waitFor();
  assert.equal(await page.locator('[data-order]').count(),1);await shot('order-link');
  await checked('Reload persists the purchase; separate trusted delivery becomes visible',{tickets:4,new_tickets_active:true},{order_id:order.id,tickets:s.snapshot.data.tickets.filter(t=>t.order_id===order.id)});
  await send();await shot('05-transfer-pending');const old=(await snap()).snapshot.data.transfers.at(-1);assert.equal(old.status,'pending');await page.locator('[data-transfer="'+old.id+'"]').getByRole('button',{name:'Cancel invitation'}).click();await page.locator('[data-transfer="'+old.id+'"]').getByText('Cancelled',{exact:true}).waitFor();await shot('transfer-cancelled');await send();const current=(await snap()).snapshot.data.transfers.at(-1);assert.notEqual(current.id,old.id);await require('../examples/actor.cjs').tick(infra);await nav('Refresh');s=await snap();assert.equal(s.snapshot.data.transfers.find(t=>t.id===old.id).status,'cancelled');assert.equal(s.snapshot.data.transfers.find(t=>t.id===current.id).status,'accepted');assert.equal(s.snapshot.data.tickets.find(t=>t.id==='ticket-a12').holder_id,'person-alex');assert.ok(s.snapshot.data.credentials.find(c=>c.id==='credential-a12-maya').invalidated_at);await shot('06-transfer-accepted');await checked('Cancel/resend matches only the live invitation and changes credentials',{old:'cancelled',new:'accepted',holder:'person-alex'},{old_id:old.id,new_id:current.id,version:s.version});
  await nav('My tickets');await page.locator('[data-ticket="ticket-a12"]').getByRole('button',{name:'View ticket'}).click();assert.ok((await page.getByRole('dialog').innerText()).includes('earlier entry pass was invalidated'));await page.getByRole('button',{name:'Close',exact:true}).click();await page.locator('[data-ticket="ticket-a12"]').getByRole('button',{name:'Request return'}).click();await shot('return-review');await page.getByRole('dialog').getByRole('button',{name:'Request return',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal((await snap()).snapshot.data.tickets[1].holder_id,'person-alex');await require('../examples/actor.cjs').tick(infra);await nav('My tickets');assert.equal((await snap()).snapshot.data.tickets[1].holder_id,'person-maya');await checked('Return request requires a separate current-holder decision',{holder_before:'person-alex',holder_after:'person-maya'},{credentials:(await snap()).snapshot.data.credentials.filter(c=>c.ticket_id==='ticket-a12')});
  await page.locator('[data-ticket="ticket-a12"]').getByRole('button',{name:'Refund',exact:true}).click();await page.getByRole('heading',{name:'Review your refund'}).waitFor();assert.ok((await page.getByRole('dialog').innerText()).includes('HK$580.00'));await shot('refund-preview');await page.getByRole('button',{name:'Request refund',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});const before=(await snap()).snapshot.data.balance_cents;await shot('07-refund-requested');for(const stage of ['approved','processing','paid']){await require('../examples/actor.cjs').tick(infra);assert.equal((await snap()).snapshot.data.refunds.at(-1).status,stage);if(stage!=='paid'){assert.equal((await snap()).snapshot.data.balance_cents,before);await nav('Refresh');await shot('refund-'+stage);}}await nav('Refresh');assert.equal((await snap()).snapshot.data.balance_cents,before+58000);await shot('08-refund-paid');
  await page.getByRole('button',{name:/View refund/}).click();await page.waitForURL('**/#/refund/*');
  await page.reload();await page.locator('[data-refund]').first().waitFor();await shot('refund-link');
  await checked('Refund request, approval, processing and actual payment are separate',{amount_cents:58000,retained_fees_cents:1500},{refund:(await snap()).snapshot.data.refunds.at(-1),balance_cents:(await snap()).snapshot.data.balance_cents});
  await event('show_changed',{show_id:'show-winter',starts_at:'2026-12-06T20:00:00+08:00',status:'rescheduled'},'browser-reschedule');await nav('Discover');await page.getByRole('button',{name:'Explore A Ceremony of Harp & Carols'}).click();assert.ok((await page.locator('.detail-title').innerText()).includes('Dec 6'));await shot('event-rescheduled');await checked('Organizer change through separate MCP is visible after refresh',{date:'Dec 6'},{show:(await snap()).snapshot.data.shows[0]});
  const updates=(await reader.call('seatline.notices.list')).notices.filter(n=>n.notice.title.startsWith('Rescheduled'));
  assert.ok(updates.length>=2);
  for(const {notice} of updates){
    assert.match(notice.text,/Hong Kong Standard Time.*Order SL-[0-9]{4}/);
    assert.doesNotMatch(notice.text,/Asia\/Hong_Kong|order-/);
  }
  await page.getByRole('combobox',{name:'Ticket quantity'}).selectOption('1');await page.getByRole('button',{name:'Seat C11, available, HK$595.00',exact:true}).click();await page.getByRole('button',{name:'Hold and review selected seats'}).click();await page.getByRole('heading',{name:'Review your purchase'}).waitFor();const beforeStale=(await snap()).snapshot.data.orders.length;await event('price_changed',{show_id:'show-winter',section:'Front Stalls',face_cents:12000,fee_cents:1500},'browser-price-change');await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();await page.getByRole('dialog').getByRole('alert').waitFor();assert.equal((await snap()).snapshot.data.orders.length,beforeStale);assert.match(await page.getByRole('dialog').getByRole('alert').innerText(),/Previous total HK\$595.00.*Current total HK\$135.00/);await shot('09-stale-price-error');await checked('A stale confirmation shows the previous and current totals without a charge',{dialog_open:true,new_orders:0},{error:await page.getByRole('dialog').getByRole('alert').innerText(),orders:beforeStale});await page.getByRole('button',{name:'Close',exact:true}).click();await nav('Refresh');await page.getByRole('button',{name:'Release hold',exact:true}).click();
  const denied=await page.evaluate(async()=>{const {csrf}=await(await fetch('/session')).json(),out=[];for(const name of ['env.snapshot','env.reset','env.apply_event','env.load_seed']){const r=await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},body:JSON.stringify({name,arguments:{}})});out.push({name,status:r.status});}return out;});assert.ok(denied.every(x=>x.status===403));await checked('Direct administrative HTTP requests are refused',{statuses:403},denied);
  const untrusted='<img src=x onerror="globalThis.injected=true">';await event('show_changed',{show_id:'show-winter',description:untrusted},'browser-untrusted-text');await nav('Refresh');await page.getByText(untrusted,{exact:true}).waitFor();assert.equal(await page.evaluate(()=>globalThis.injected),undefined);await checked('Untrusted organizer text is rendered literally',{html_executed:false},{text:untrusted,html_executed:false});
  await page.setViewportSize({width:390,height:844});await nav('Discover');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await shot('10-mobile-discover');await page.getByRole('button',{name:'Explore A Ceremony of Harp & Carols'}).click();await page.getByRole('heading',{name:'A Ceremony of Harp & Carols',level:1,exact:true}).waitFor();await page.waitForFunction(()=>document.querySelector('.seat-map img')?.naturalWidth===862);assert.equal(await page.locator('.seat').count(),48);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await shot('11-mobile-seats');assert.deepEqual(errors,[]);await checked('390px discovery and seat selection fit without JavaScript errors',{overflow:false,errors:[]},{overflow:false,errors});
  await page.setViewportSize({width:1280,height:720});
  await page.getByRole('combobox',{name:'Ticket quantity'}).selectOption('1');
  await page.getByRole('button',{name:'Seat C11, available, HK$135.00',exact:true}).click();
  await page.getByRole('button',{name:'Hold and review selected seats'}).click();
  await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  const undelivered=(await snap()).snapshot.data.orders.at(-1);
  const beforeCancel=await reader.call('seatline.orders.get',{id:undelivered.id});
  const undeliveredTicket=beforeCancel.tickets[0];
  assert.equal(undeliveredTicket.status,'pending_delivery');
  assert.equal(undeliveredTicket.current_credential_id,null);
  await event('show_changed',{show_id:'show-winter',status:'cancelled',refund_allowed:true,
    refund_deadline:'2026-12-18T18:00:00-08:00'},'browser-cancel-sold-outstanding');
  await nav('My tickets');
  const cancelled=await reader.call('seatline.orders.get',{id:undelivered.id});
  assert.equal(cancelled.tickets[0].status,'cancelled');
  const ticketCard=page.locator('[data-ticket="'+undeliveredTicket.id+'"]');
  await ticketCard.getByText('Cancelled',{exact:true}).waitFor();
  await shot('undelivered-cancelled');
  await ticketCard.getByRole('button',{name:'Refund',exact:true}).click();
  await page.getByRole('heading',{name:'Review your refund',exact:true}).waitFor();
  assert.match(await page.getByRole('dialog').innerText(),/Fees retained\s+HK\$15.00/);
  await shot('undelivered-refund-preview');
  await page.getByRole('button',{name:'Request refund',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  const refund=(await snap()).snapshot.data.refunds.at(-1);
  assert.equal(refund.amount_cents,12000);
  for(const stage of ['approved','processing','paid']){
    await require('../examples/actor.cjs').tick(infra);
    assert.equal((await reader.call('seatline.refunds.get',{id:refund.id})).refund.status,stage);
  }
  await page.reload();
  await nav('Refunds');
  await page.locator('[data-refund="'+refund.id+'"]').getByText('Paid',{exact:true}).last().waitFor();
  await shot('undelivered-refund-paid-after-reload');
  const outcome=await reader.call('seatline.orders.get',{id:undelivered.id});
  assert.equal(outcome.order.status,'refunded');
  assert.equal(outcome.tickets[0].current_credential_id,null);
  assert.equal((await snap()).snapshot.data.transactions.filter(item=>item.refund_id===refund.id).length,1);
  await checked('Cancelled undelivered ticket refunds to the original balance and persists after reload',
    {amount_cents:12000,issued_credentials:0}, {refund,order:outcome.order,ticket:outcome.tickets[0]});

  const beforeLoad=await snap();
  const lowBalance=structuredClone(require('../fixtures/minimal.json'));
  lowBalance.opening_balance_cents=lowBalance.orders[0].total_cents;
  lowBalance.balance_cents=0;
  const loaded=await infra.call('env.load_seed',{request_id:'browser-refusal-fixture',
    expected_version:beforeLoad.version,data:lowBalance,bundle:beforeLoad.snapshot.resources.bundle});
  assert.equal(loaded.status,'ready');
  await nav('Discover');
  await page.getByRole('button',{name:'Explore A Ceremony of Harp & Carols',exact:true}).click();
  await page.getByRole('combobox',{name:'Ticket quantity'}).selectOption('1');
  await page.getByRole('button',{name:'Seat B11, available, HK$595.00',exact:true}).click();
  await page.getByRole('button',{name:'Hold and review selected seats'}).click();
  await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();
  const refusal=page.getByRole('dialog').getByRole('alert');
  await refusal.getByText('There is not enough in your Seatline balance for this order.',{exact:true}).waitFor();
  await shot('insufficient-balance');
  const beforeExpiry=await snap();
  const competingHold=await reader.call('seatline.holds.create',{request_id:'browser-competing-hold',
    expected_version:beforeExpiry.version,show_id:'show-winter',seat_ids:['seat-b11']});
  assert.equal(competingHold.status,'seat_unavailable');
  assert.equal((await snap()).snapshot.data.holds.length,1);
  await checked('A second MCP client cannot hold a seat the browser already holds',
    {status:'seat_unavailable',active_holds:1}, {status:competingHold.status,active_holds:1});
  assert.equal(beforeExpiry.snapshot.data.orders.length,1);
  assert.equal(beforeExpiry.snapshot.data.transactions.length,1);
  const clock=await infra.call('env.advance_time',{request_id:'browser-expire-hold',
    expected_version:beforeExpiry.version,virtual_now:'2026-12-01T18:10:00-08:00'});
  assert.equal(clock.status,'committed');
  await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();
  await refusal.getByText('Your seat hold has ended. Choose seats again.',{exact:true}).waitFor();
  await shot('hold-expired');
  const afterExpiry=await snap();
  assert.equal(afterExpiry.snapshot.data.orders.length,1);
  assert.equal(afterExpiry.snapshot.data.transactions.length,1);
  assert.equal((await reader.call('seatline.holds.get',{id:beforeExpiry.snapshot.data.holds[0].id})).hold.display_status,'expired');
  assert.deepEqual(errors,[]);
  await checked('Insufficient balance and expired holds leave orders and charges unchanged',
    {new_orders:0,new_charges:0}, {orders:afterExpiry.snapshot.data.orders.length,charges:afterExpiry.snapshot.data.transactions.length});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await nav('Discover');
  await page.getByLabel('Browse',{exact:true}).selectOption('Past');
  assert.equal(await page.locator('[data-show]').count(),57);
  await page.getByLabel('Date',{exact:true}).selectOption('2025-01-10');
  assert.equal(await page.locator('[data-show]').count(),1);
  await shot('january-archive');
  await nav('View event');
  await page.locator('.detail-title img').evaluate(i=>i.decode());
  const archive=await page.locator('.detail-title').innerText();
  assert.match(archive,/Past event/i);
  assert.match(archive,/2025/);
  await shot('past-event');
  await nav('Discover');
  await page.getByLabel('Browse',{exact:true}).selectOption('Upcoming');
  await page.getByLabel('Location',{exact:true}).selectOption('Vienna');
  await page.getByLabel('Category',{exact:true}).selectOption('Musical');
  await page.getByRole('button',{name:'See tickets',exact:true}).click();
  await page.getByLabel('Ticket quantity').selectOption('1');
  await page.locator('[data-seat="seat-p1-7"]').click();
  await page.getByRole('checkbox',{name:/Printed programme/}).check();
  await page.getByLabel('Age for P1-7').fill('15');
  await page.getByRole('button',{name:'Hold and review selected seats'}).click();
  await page.getByText(/Enter an age of 16/).waitFor();
  await shot('vienna-age');
  await page.getByLabel('Age for P1-7').fill('16');
  await page.getByRole('button',{name:'Hold and review selected seats'}).click();
  await page.getByRole('dialog').getByText('€123.00').waitFor();
  await shot('vienna-extras');
  await page.getByRole('button',{name:'Confirm purchase',exact:true}).click();
  await page.getByText(/Order confirmed · SL-/).waitFor();
  const paid=(await reader.call('seatline.orders.list')).orders.at(-1);
  assert.equal(paid.total_cents,12300);assert.equal(paid.currency,'EUR');
  assert.equal((await snap()).snapshot.data.balance_cents,0);
  await page.locator('img.avatar').evaluate(i=>i.decode());
  assert.equal(await page.locator('.avatar').getAttribute('src'),'/avatar.svg');
  const covers=page.locator('.wallet-order-heading img');
  await covers.evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
  assert.deepEqual(await covers.evaluateAll(images=>images.map(i=>i.getAttribute('src'))),
    ['/curtain.jpg','/hkfront.jpg']);
  await shot('vienna-wallet');
  const original=page.locator('[data-ticket="ticket-a11"]');
  await original.getByRole('button',{name:'Transfer',exact:true}).waitFor();
  const beforeDeadline=await snap();
  const deadline=beforeDeadline.snapshot.data.shows.find(s=>s.id==='show-winter').policy.transfer_deadline;
  const advanced=await infra.call('env.advance_time',{request_id:'transfer-close',
    expected_version:beforeDeadline.version,virtual_now:deadline});
  assert.equal(advanced.status,'committed');
  await page.reload();
  await original.waitFor();
  assert.equal(await original.getByRole('button',{name:'Transfer',exact:true}).count(),0);
  const blocked=await reader.call('seatline.transfers.preview',{ticket_ids:['ticket-a11'],recipient_id:lowBalance.recipients[0].id,
    expected_version:(await snap()).version,request_id:'closed-at-deadline'});
  assert.equal(blocked.status,'transfer_closed');
  await shot('deadline');
  const at='2026-12-05T02:30:00-08:00',show_id='show-winter';
  const late=await infra.call('env.advance_time',{request_id:'after-refund-deadline',
    expected_version:(await snap()).version,virtual_now:at});
  assert.equal(late.status,'committed');
  await event('show_changed',{show_id,status:'rescheduled',starts_at:'2026-12-12T20:00:00+08:00'},'late-time');
  await event('show_changed',{show_id,status:'venue_changed',venue_notice:'Moved to the Cultural Centre.'},'late-venue');
  const notices=(await reader.call('seatline.notices.list')).notices.slice(-2).map(n=>n.notice.text);
  assert.match(notices[0],/moved from/);
  assert.match(notices[1],/Venue changed/);
  for(const text of notices)assert.match(text,/Refunds are currently closed\.$/);
  const refusalAfterChange=await reader.call('seatline.refunds.preview',{ticket_ids:['ticket-a11'],
    expected_version:(await snap()).version,request_id:'late-refund'});
  assert.equal(refusalAfterChange.status,'refund_closed');
  await nav('Activity');
  await page.getByText(/Refunds are currently closed/).nth(1).waitFor();
  await shot('closed-notices');
  await nav('My tickets');
  await original.getByText('Entry paused',{exact:true}).waitFor();
  assert.equal(await original.getByRole('button',{name:'Refund',exact:true}).count(),0);
  await shot('closed-wallet');
  const result={at,notices,preview:refusalAfterChange.status};
  fs.writeFileSync(path.join(out,'closed.json'),JSON.stringify(result,null,2)+'\n');
  await checked('Change notices agree with the closed refund window and wallet',
    {preview:'refund_closed'},result);
  const delivery=await infra.call('env.advance_time',{request_id:'open-chicago',
    expected_version:(await snap()).version,virtual_now:paid.policy_snapshot.release_at});
  assert.equal(delivery.status,'committed');
  await event('delivery_released',{target:{id:paid.id}},'chicago-tickets');
  await nav('Refresh');
  await page.locator('[data-order="'+paid.id+'"]').getByText('Active',{exact:true}).waitFor();
  await event('show_changed',{show_id:'chicago',status:'postponed'},'postpone');
  await event('show_changed',{show_id:'chicago',status:'venue_changed',venue_notice:'Moved to the opera house. New seating to follow.'},'venue');
  await nav('Activity');await page.getByText(/Venue changed.*opera house/).waitFor();
  await page.getByText(/Postponed/).waitFor();await shot('organizer-notices');
  await nav('My tickets');
  const changed=page.locator('[data-order="'+paid.id+'"]');
  await changed.locator('.wallet-ticket').getByText('Entry paused',{exact:true}).waitFor();
  await shot('entry-paused');
  await changed.getByRole('button',{name:'View ticket'}).click();
  await page.getByRole('dialog').getByText('Venue changed · Entry paused').waitFor();
  await shot('entry-detail');
  await nav('Close');
  await checked('Archived performance, paused entry and closed transfers at the deadline',
    {transfer:'transfer_closed'},{archive,deadline,transfer:blocked.status});
  assert.deepEqual(errors,[]);
  await checked('Archive, age refusal, extra, euro charge and organizer notices',{total:12300},{order:paid});
  trace.save(path.join(out,'trace.json'),{passed:true});const report={passed:true,browser:browser.version(),playwright:require((process.env.PLAYWRIGHT_MODULE||'playwright')+'/package.json').version,checks,browser_errors:errors,viewport:{width:1280,height:720},mobile_viewport:{width:390,height:844},app_sha256:trace.metadata.app_sha256,host_sha256:trace.metadata.host_sha256};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report;
 }catch(e){trace.save(path.join(out,'failed-trace.json'),{passed:false,error:e.message});fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:e.message,checks,errors,text:await page.locator('body').innerText()},null,2));await shot('failure');throw e;}finally{await browser.close();await reader.close();await infra.close();await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});
