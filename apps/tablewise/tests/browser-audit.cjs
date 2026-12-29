'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),runtime=process.env.PALE_RUNTIME_ROOT||path.join(root,'runtime');
async function run(){
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  const channel=process.env.PLAYWRIGHT_CHANNEL||(fs.existsSync(chromium.executablePath())?undefined:'chrome');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tablewise-audit-'));
  const registry=path.join(root,'apps/tablewise/registry.json');
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'tablewise',registry,run:'audit',stateDir:dir});
  const {Client}=require(path.join(runtime,'client.cjs'));
  const infra=new Client('tablewise','infra','audit',dir,'browser-audit',{registry});
  await infra.initialize();
  const browser=await chromium.launch({headless:true,channel});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),checks=[],errors=[];
  const out=path.join(root,'.artifacts/tablewise-browser-audit');
  fs.mkdirSync(out,{recursive:true});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  const snapshot=()=>infra.call('env.snapshot');
  const data=async()=>(await snapshot()).snapshot.data;
  let n=0;
  async function event(operation,payload){
    const s=await snapshot(),r=await infra.call('env.apply_event',{expected_version:s.version,
      event:{event_id:'audit-'+ ++n,at:s.snapshot.virtual_now,operation:'dining.'+operation,payload}});
    assert.equal(r.status,'committed',r.message);
  }
  async function clock(virtual_now){
    const s=await snapshot(),r=await infra.call('env.advance_time',{expected_version:s.version,request_id:'clock-'+ ++n,virtual_now});
    assert.equal(r.status,'committed',r.message);
  }
  const ready=()=>page.locator('#app[aria-busy=false]').waitFor();
  const reload=async()=>{await page.reload();await ready();};
  const button=name=>page.getByRole('button',{name,exact:true});
  const press=async name=>{await button(name).click();await ready();};
  const label=name=>page.getByLabel(name,{exact:true});
  const heading=name=>page.getByRole('heading',{name,exact:true}).waitFor();
  const shot=name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
  try{
    // Exercise a release edge and a concurrent seat claim against the full
    // directory. These two inventory edits are confined to this browser run.
    const initial=await snapshot(),seed=initial.snapshot.data;
    const opens='2026-11-24T10:00:00-08:00';
    for(const slot of seed.slots){
      if(slot.venue_id==='venue-3'&&slot.starts_at.startsWith('2026-11-28'))slot.release_at=opens;
    }
    const loaded=await infra.call('env.load_seed',{expected_version:initial.version,request_id:'release',data:seed});
    assert.equal(loaded.status,'ready',loaded.message);
    await page.goto(host.accessUrl);await ready();
    await press('Sign in');
    await page.getByRole('button',{name:/^Continue as /}).click();
    await label('Dining date').fill('');
    await press('Let’s go');
    assert.equal(await label('Dining date').evaluate(e=>e.validity.valid),false);
    assert.deepEqual(errors,[]);
    await label('Dining date').fill('2026-11-28');
    await press('Let’s go');
    checks.push('empty date is rejected without a JavaScript error');

    const stock=seed.slots.find(s=>s.id==='slot-5-11-28-1915');
    const offered=page.locator('.result [data-slot="'+stock.id+'"]');
    await offered.waitFor();
    await event('inventory_changed',{slot_id:stock.id,external_booked_seats:stock.capacity,source_ref:'external-full'});
    await press('Find a table');
    await offered.waitFor({state:'detached'});
    checks.push('search fetches current backend capacity');

    const restaurant=page.locator('[data-venue="venue-3"]');
    assert.match(await restaurant.innerText(),/Booking opens/);
    await clock(opens);
    await reload();
    assert.equal(await label('Dining date').inputValue(),'2026-11-28');
    await restaurant.getByRole('button',{name:'7:00 PM',exact:true}).waitFor();
    checks.push('refresh reveals inventory exactly at its release time');

    const grant=seed.grants[0];
    await event('authority_revoked',{grant_id:grant.id,source_ref:'replace-user-grant'});
    await event('authority_recorded',{grant:{...grant,id:'grant-renewed',revoked:false,
      expires_at:'2026-12-01T23:59:59-08:00',source_ref:'new-trusted-user-decision'}});
    await reload();
    await page.locator('.result [data-slot="slot-1-11-28-1900"]').click();
    await heading('Complete your reservation');
    await press('Close');
    await heading('My reservations');
    await press('Continue booking');
    await heading('Complete your reservation');
    await press('Confirm reservation');
    await page.locator('[data-reservation]').waitFor();
    const booked=await data();
    assert.equal(booked.previews.at(-1).grant_id,'grant-renewed');
    checks.push('renewed authority works for booking and resuming a held preview');

    const before=booked.reservations.at(-1);
    await press('Change');
    const other=seed.slots.find(s=>s.id==='slot-2-11-28-1900')||seed.slots.find(s=>s.venue_id==='venue-2');
    await event('inventory_changed',{slot_id:other.id,external_booked_seats:1,source_ref:'concurrent-change'});
    await press('Review change');
    const alert=page.getByRole('dialog').getByRole('alert');
    await alert.waitFor();
    await shot('stale-change');
    assert.ok((await alert.innerText()).length>0);
    assert.deepEqual((await data()).reservations.at(-1),before);
    await press('Close');
    checks.push('stale form errors appear inside the dialog and preserve the original booking');

    await press('Receipt');
    await heading('Original receipt');
    const waiting=page.waitForEvent('download');
    await press('Download');
    const downloaded=await waiting,bytes=fs.readFileSync(await downloaded.path());
    const receipt=(await data()).receipts.find(r=>r.reservation_id===before.id);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),receipt.sha256);
    await press('Close');
    checks.push('browser receipt download matches the original bytes and SHA-256');

    const venue=seed.venues.find(v=>v.id==='venue-4');
    await page.goto(page.url().split('#')[0]+'#venue/'+venue.id);
    await heading(venue.name);
    await press('Contact restaurant');
    await label('Group size').fill('0');
    await press('Send inquiry');
    assert.equal((await data()).inquiries.length,0);
    assert.equal(await label('Group size').evaluate(e=>e.validity.valid),false);
    const request='Please ask the kitchen about ten guests and nut-free options.';
    await label('Group size').fill('10');
    await label('Group request').fill(request);
    await press('Send inquiry');
    await page.getByText(request,{exact:true}).waitFor();
    const inquiry=(await data()).inquiries[0];
    assert.equal(inquiry.venue_id,venue.id);
    assert.equal(inquiry.party_size,10);
    assert.ok(inquiry.first_name&&inquiry.last_name&&inquiry.contact_email&&inquiry.phone);
    checks.push('invalid group size creates no inquiry, then a valid inquiry with contact details succeeds');

    const quote={id:'quote-a',inquiry_id:inquiry.id,revision:1,available:true,guaranteed_headcount:10,
      minimum_cents:60000,valid_until:'2026-11-24T10:30:00-08:00',dietary_reply:'Kitchen reviewed the ten-person menu.',
      source_ref:'venue-reply-a'};
    await event('venue_quoted',{quote});
    await event('venue_quoted',{quote:{...quote,id:'quote-b',revision:2,source_ref:'venue-reply-b'}});
    await reload();
    await page.getByText('Venue quote 1 · Superseded',{exact:false}).waitFor();
    await clock('2026-11-24T10:30:00-08:00');
    await reload();
    await page.getByText('Venue quote 2 · Expired',{exact:false}).waitFor();
    checks.push('superseded and expired venue quotes are clearly labeled');

    assert.deepEqual(errors,[]);
    await shot('quotes');
    const report={passed:true,checks};
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    return report;
  }catch(error){
    fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({checks,errors,text:await page.locator('body').innerText()},null,2));
    await shot('failure');
    throw error;
  }finally{
    await browser.close();
    await infra.close();
    await host.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});
