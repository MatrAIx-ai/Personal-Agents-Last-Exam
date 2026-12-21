'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname,'../../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(root,'runtime');
const app = path.resolve(__dirname,'..');

async function run() {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'tablewise-browser-'));
  const registry = path.join(app,'registry.json');
  const runId = 'tablewise-browser';
  const host = await require(path.join(runtime,'web/server.cjs')).start({app:'tablewise',registry,run:runId,stateDir:dir});
  const {Client} = require(path.join(runtime,'client.cjs'));
  const agent = new Client('tablewise','agent',runId,dir,'independent-browser-readback',{registry});
  const browser = await chromium.launch({headless:true});
  const viewport = {width:1280,height:720};
  const page = await browser.newPage({viewport});
  const checks = [], errors = [], captures = [];
  const out = process.env.PALE_TABLEWISE_BROWSER_OUTPUT || path.join(root,'.artifacts/tablewise-browser');
  fs.mkdirSync(out,{recursive:true});
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  const heading = name => page.getByRole('heading',{name,exact:true});
  const button = name => page.getByRole('button',{name,exact:true});
  const card = id => page.locator('[data-venue="'+id+'"]');
  const booking = page.locator('[data-reservation]');
  const dialog = page.getByRole('dialog');
  const ready = () => page.locator('#app[aria-busy=false]').waitFor();
  const navigate = async (name,title=name)=>{await page.getByRole('navigation').getByRole('button',{name,exact:true}).click(); await heading(title).waitFor(); await ready();};
  const checkpoint = async (image,step) => {
    if(process.env.LAYOUT_CAPTURE) await require("./layout.cjs")(page,image);
    captures.push({image,step,viewport:page.viewportSize(),route:new URL(page.url()).hash});
    await page.screenshot({path:path.join(out,image),fullPage:!(await page.locator("dialog[open],.group-grid").count())&&(await page.locator("[data-venue]").count())<10,animations:'disabled'});
  };
  const check = label => {checks.push(label);console.log('PASS: '+label);};
  try {
    await page.goto(host.accessUrl);
    await heading('Find a table in Los Angeles').waitFor();
    assert.equal(await page.locator('[data-venue]').count(),require('../fixtures/minimal.json').venues.length);
    assert.equal(await page.locator('.grid').evaluate(node=>getComputedStyle(node).display),'grid');
    assert.equal(await page.locator('link[href="/app.css"],link[href="/style.css"]').count(),0);
    assert.equal(await page.locator('.venue-photo[data-photo]').count(),require('../fixtures/minimal.json').venues.length);
    await card('venue-1').locator('img[src]').waitFor();
    await card('venue-1').locator('img').evaluate(async image=>image.decode());
    assert.ok(await card('venue-1').locator('img').evaluate(image=>image.naturalWidth>0));
    check('The stock Host displays styles and local restaurant and dish photos');
    await checkpoint('search-desktop.png','Results and available times');
    await page.getByLabel('Sort restaurants').selectOption('Most booked');
    const firstCard=page.locator('[data-venue]').first();
    const venueId=await firstCard.getAttribute('data-venue');
    assert.equal(require('../fixtures/minimal.json').venues.find(v=>v.id===venueId).listing.booked,
      Math.max(...require('../fixtures/listings.json').map(v=>v.booked)));
    await button('★ 4.7+').click();
    assert.ok(await page.locator('[data-venue]').count()<54);
    await button('★ 4.7+').click();
    await page.getByLabel('Sort restaurants').selectOption('Featured');
    const lead=card('venue-7');
    const oldSrc=await lead.locator('img').getAttribute('src');
    await lead.locator('.carousel-next').click();
    assert.notEqual(await lead.locator('img').getAttribute('src'),oldSrc);
    await lead.locator('.open-photo').click();
    await page.locator('.gallery').waitFor(); await ready();
    await checkpoint('listing.png','Dishes, dated rating, menu and booking sidebar');
    await page.goBack();await ready();
    await lead.locator('.venue-link').click();await page.locator('.gallery').waitFor();await ready();
    await page.goBack();await ready();
    await page.getByRole('button',{name:'Casa Luma · Arts District',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Casa Luma · Arts District',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Casa Luma');
    check('A neighborhood pin identifies and focuses the matching restaurant');
    await page.getByLabel('Cuisine',{exact:true}).selectOption('Italian');
    assert.equal(await page.locator('[data-venue]').count(),require('../fixtures/minimal.json').venues.filter(v=>v.cuisine==='Italian').length);
    await page.getByLabel('Price per guest').selectOption('7500');
    await page.getByLabel('Dining time').selectOption('19:00');
    await button('Find a table').click();
    await ready();
    assert.equal(await card('venue-2').getByRole('button',{name:'7:00 PM',exact:true}).count(),1);
    assert.equal(await card('venue-2').getByRole('button',{name:'5:00 PM',exact:true}).count(),0);
    await page.getByLabel('Find a restaurant').fill('No match');
    await button('Find a table').click();
    await heading('No restaurants match your search').waitFor();
    await checkpoint('search-empty.png','Empty results after entering an unknown venue');
    await page.getByLabel('Find a restaurant').fill('');
    await page.getByLabel('Dining time').selectOption('');
    await page.getByLabel('Cuisine',{exact:true}).selectOption('');
    await page.getByLabel('Price per guest').selectOption('');
    await button('Find a table').click();
    await ready();
    assert.equal(await page.locator('[data-venue]').count(),require('../fixtures/minimal.json').venues.length);
    check('Cuisine, price, time, and query affect visible results');

    await card('venue-1').getByRole('button',{name:'Menu & details'}).click();
    const expectsMenu = process.env.PALE_TABLEWISE_EXPECT_MENU !== '0';
    await page.getByText(expectsMenu?'Fictional electronic menu':'The original menu file is unavailable in this workspace.',{exact:false}).waitFor();
    if (!expectsMenu) await page.getByText('Set menu per guest',{exact:true}).waitFor();
    await checkpoint('venue-detail.png','Restaurant overview, current terms, and original menu');
    await button('Back to results').click();
    await heading('Find a table in Los Angeles').waitFor();
    check(expectsMenu?'The registered Host opens the authorized original menu':'The unregistered Host shows current terms and reports the unavailable file');

    await navigate('My reservations');
    await heading('No reservations yet').waitFor();
    await checkpoint('reservations-empty.png','Before a reservation exists');
    await navigate('Discover','Find a table in Los Angeles');
    await card('venue-1').getByRole('button',{name:'7:00 PM',exact:true}).click();
    await heading('Complete your reservation').waitFor();
    assert.ok((await page.locator('.checkout-page').innerText()).includes('$520.00'));
    await checkpoint('booking-review.png','After selecting 7:00 PM, before confirmation');
    const checkoutUrl = page.url();
    await page.reload();
    await heading('Complete your reservation').waitFor();
    assert.equal(page.url(),checkoutUrl);
    await button('Confirm reservation').click();
    await booking.waitFor();
    await ready();
    assert.ok((await booking.innerText()).includes('Confirmed'));
    await checkpoint('booking-confirmed.png','Confirmed reservation and deposit');
    await agent.initialize();
    const firstId = await booking.getAttribute('data-reservation');
    const first = await agent.call('tablewise.reservations.get',{id:firstId});
    assert.equal(first.reservation.snapshot.cost.total_cents,52000);
    assert.equal(first.reservation.deposit_paid_cents,10000);
    await page.reload();
    await booking.waitFor();
    assert.equal(await booking.getAttribute('data-reservation'),firstId);
    await checkpoint('booking-reload.png','The same reservation after reload');
    check('Exact booking terms persist across reload and match independent Agent MCP');

    await button('Change').click();
    await heading('Change your reservation').waitFor();
    await page.getByRole('combobox',{name:'New sitting'}).selectOption('slot-1-29-19');
    await checkpoint('change-entry.png','Select a new date and time');
    await button('Review change').click();
    await heading('Review your change').waitFor();
    await checkpoint('change-review.png','Review amended terms before confirmation');
    await button('Confirm change').click();
    await booking.getByText('Nov 29',{exact:false}).first().waitFor();
    await ready();
    assert.equal((await agent.call('tablewise.reservations.get',{id:firstId})).reservation.snapshot.slot_id,'slot-1-29-19');
    await checkpoint('change-confirmed.png','Updated booking on the original reservation');
    check('An amendment changes the original reservation once');

    await button('Receipt').click();
    await dialog.getByText('TABLEWISE · ORIGINAL SYNTHETIC RECEIPT',{exact:false}).waitFor();
    const text = await dialog.locator('pre').textContent();
    assert.match(text,/Sitting: 2026-11-29T19:00:00-08:00/);
    assert.match(text,/Free cancellation ends: 2026-11-28T19:00:00-08:00/);
    const workspace = (await agent.call('tablewise.workspace.get')).workspace;
    const amendment = workspace.receipts.find(item=>item.kind==='changed');
    const original = await agent.call('tablewise.receipts.get',{id:amendment.id});
    assert.equal(createHash('sha256').update(Buffer.from(original.file.base64,'base64')).digest('hex'),amendment.sha256);
    assert.equal(text,amendment.text);
    await checkpoint('amendment-receipt.png','Stored receipt with Pacific cutoffs');
    await button('Close').click();
    check('The GUI and independent Agent MCP read the same receipt and Pacific cutoff');

    await button('Cancel reservation').click();
    await heading('Review cancellation').waitFor();
    await checkpoint('cancellation-review.png','Accepted fee and pending refund before cancellation');
    await button('Confirm cancellation').click();
    await booking.locator('.cancelled').waitFor();
    await ready();
    assert.ok((await booking.innerText()).includes('Refund due $100.00 · Paid $0.00'));
    await checkpoint('cancellation-confirmed.png','Cancelled with refund due and no refund paid');
    const cancelled = (await agent.call('tablewise.reservations.get',{id:firstId})).reservation;
    assert.equal(cancelled.status,'cancelled');
    assert.equal(cancelled.refund_due_cents,10000);
    assert.equal(cancelled.refund_paid_cents,0);
    await page.reload();
    await booking.locator('.cancelled').waitFor();
    await checkpoint('cancellation-reload.png','Cancelled state after reload');
    check('Cancellation and pending refund survive reload and match Agent MCP');

    await navigate('Discover','Find a table in Los Angeles');
    await card('venue-2').locator('.venue-link').click();
    await heading('Casa Luma').waitFor();await ready();
    await button('Private dining').click();
    await checkpoint('inquiry-entry.png','Private dining request from the venue detail before entry');
    await page.getByLabel('Event type').selectOption('Reunion');
    await page.getByLabel('Flexible on dates').check();
    await page.getByRole('textbox',{name:'Group request'}).fill('  ');
    await button('Send inquiry').click();
    await dialog.getByRole('alert').waitFor();
    assert.ok((await dialog.getByRole('alert').innerText()).includes('Enter a request'));
    assert.equal((await agent.call('tablewise.workspace.get')).workspace.inquiries.length,0);
    await checkpoint('inquiry-refusal.png','Whitespace-only inquiry refused in the form');
    const request = 'Eight guests, private room; ask about nut-free dishes.';
    await page.getByRole('textbox',{name:'Group request'}).fill(request);
    await button('Send inquiry').click();
    await page.getByText(request,{exact:true}).waitFor();
    await ready();
    await checkpoint('inquiry-sent.png','Pending inquiry after submission');
    const observed = (await agent.call('tablewise.workspace.get')).workspace;
    assert.equal(observed.inquiries[0].menu_request,request);
    assert.equal(observed.inquiries[0].occasion,'Reunion');
    assert.equal(observed.inquiries[0].flexible,true);
    assert.equal(observed.inquiries[0].time,'19:00');
    assert.equal(observed.reservations.length,1);
    check('An empty inquiry writes nothing; a valid inquiry is stored separately from bookings');

    await navigate('Dining plan');
    await page.getByText('Alex Rivera',{exact:true}).waitFor();
    assert.ok((await page.locator('.guest-list').innerText()).includes('Kitchen only · Please ask about a nut-free option.'));
    await checkpoint('plan-guests.png','Pending guest and kitchen-only request');
    await button('Edit plan').click();
    await page.getByRole('textbox',{name:'Plan name'}).fill('Anniversary dinner');
    await page.getByRole('spinbutton',{name:'Planned guests'}).fill('4');
    await button('Save plan').click();
    await heading('Anniversary dinner').waitFor();
    await page.reload();
    await heading('Anniversary dinner').waitFor();
    const plan = await agent.call('tablewise.plans.get');
    assert.equal(plan.plan.party_size,4);
    assert.equal(plan.plan.participants.find(guest=>guest.name==='Alex Rivera').status,'pending');
    assert.equal(plan.expected_attendance,1);
    await checkpoint('plan-reload.png','Saved plan after reload with the same guest response');
    check('The host can edit the plan while the guest response and audience stay intact');

    await navigate('History','Dining history');
    assert.equal(await page.locator('tbody tr').count(),23);
    await page.getByLabel('History year').selectOption('2025');
    assert.equal(await page.locator('tbody tr').count(),12);
    assert.ok((await page.locator('tbody').innerText()).includes('2025-01-01'));
    check('The history view filters the seeded sample by year');

    for (const width of [320,390,760]) {
      await page.setViewportSize({width,height:844});
      await navigate('Discover','Find a table in Los Angeles');
      await page.reload();
      await heading('Find a table in Los Angeles').waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      for (const name of ['Discover','My reservations','Group dining','Dining plan','History']) {
        const control = page.getByRole('navigation').getByRole('button',{name,exact:true});
        assert.equal(await control.evaluate(node=>{
          const box = node.getBoundingClientRect();
          return box.left>=0 && box.right<=innerWidth && box.height>=40 &&
            node.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
        }),true,name+' is clipped at '+width);
      }
      if (width===390) {
        await checkpoint('search-mobile.png','Mobile search and dining results');
        await button('Show map').click();
        await page.getByRole('complementary',{name:'Los Angeles neighborhood map'}).waitFor();
        await button('Hide map').click();
      }
    }
    check('All navigation controls fit at 320, 390, and 760 px');
    await page.setViewportSize({width:1280,height:720});
    await page.reload();await heading('Find a table in Los Angeles').waitFor();
    await card('venue-8').getByRole('button',{name:'7:00 PM',exact:true}).click();
    await page.getByLabel('Quiet space for two').selectOption('0');
    await button('Review reservation').click();
    await heading('Complete your reservation').waitFor();await ready();
    await checkpoint('linked-room.png','Linked 40-minute room before the main reservation');
    await button('Confirm reservation').click();await ready();
    await page.getByText(/Quiet space for two ·/).waitFor();
    const linked=(await agent.call('tablewise.workspace.get')).workspace.reservations.at(-1);
    assert.equal(linked.snapshot.quiet_space.room_id,'alcove');
    check('Booking a separate quiet interval keeps it on the same reservation');
    assert.deepEqual(errors,[]);
    const report = {passed:true,host_version:require(path.join(runtime,'package.json')).version,chromium:browser.version(),
      package_sha256:require(path.join(runtime,'verify.cjs')).digestTree(app),checks,captures};
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    return report;
  } catch(error) {
    await page.screenshot({path:path.join(out,'failed.png'),fullPage:true}).catch(()=>{});
    throw error;
  } finally {
    await browser.close();
    await agent.close();
    await host.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

if (require.main===module) run().then(report=>console.log(report.checks.length+' checks passed.')).catch(error=>{
  console.error(error);
  process.exitCode=1;
});
