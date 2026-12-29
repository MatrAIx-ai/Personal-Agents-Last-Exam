'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
async function run(){
  const root=path.resolve(__dirname,'../../..'),runtime=process.env.PALE_RUNTIME_ROOT||path.join(root,'runtime');
  const registry=path.resolve(__dirname,'../registry.json'),run='dining';
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'dining-'));
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'tablewise',registry,run,stateDir});
  const {Client}=require(path.join(runtime,'client.cjs')),infra=new Client('tablewise','infra',run,stateDir,'test',{registry});
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  const channel=process.env.PLAYWRIGHT_CHANNEL||(fs.existsSync(chromium.executablePath())?undefined:'chrome');
  const browser=await chromium.launch({headless:true,channel});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  const snap=()=>infra.call('env.snapshot');
  const button=name=>page.getByRole('button',{name,exact:true});
  const out=path.join(root,'.artifacts/dining-preview');
  fs.mkdirSync(out,{recursive:true});
  const shot=name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
  const ready=()=>page.locator('#app[aria-busy=false]').waitFor();
  const label=name=>page.getByLabel(name,{exact:true});
  const press=async name=>{await button(name).click();await ready();};
  let seq=0;
  async function send(name,args){
    const result=await infra.call('env.'+name,{...args,expected_version:(await snap()).version,
      ...(name==='apply_event'?{}:{request_id:'req-'+ ++seq})});
    assert.equal(result.status,name==='load_seed'?'ready':'committed',JSON.stringify(result).slice(0,300));
  }
  async function seed(name,party,day,venue){
    await send('load_seed',require('../examples/'+name+'.cjs')());
    await page.goto(host.accessUrl);
    await press('Sign in');
    await page.getByRole('button',{name:/^Continue as /}).click();
    await label('Dining date').waitFor();
    await label('Dining date').fill(day);
    await label('Party size').selectOption(party);
    await press('Let’s go');
    await page.locator('[data-venue="'+venue+'"]').getByRole('button',{name:'7:00 PM'}).click();
    await page.getByRole('heading',{name:'Complete your reservation'}).waitFor();
  }
  const current=async()=> (await snap()).snapshot.data.reservations.at(-1);
  try{
    await infra.initialize();
    await seed('birthday','6','2027-03-20','olive');
    await label('Dietary note').fill('One guest has celiac disease.');
    await press('Confirm reservation');
    const at='2027-03-09T10:00:00-08:00';
    await send('advance_time',{virtual_now:at});
    await send('apply_event',{event:{at,event_id:'menu',operation:'dining.service_changed',
      payload:{venue_id:'olive',slot_ids:['olive-20-1900'],alternative_slot_ids:['olive-19-1900','olive-21-1130'],
        menu:{name:'Hand-Rolled Pasta Night',description:'Fresh pasta',price_cents:7800,substitutions:false},
        message:'Menu change',source_ref:'service'}}});
    await page.reload();await ready();
    const card=page.locator('[data-reservation]');
    assert.match(await card.innerText(),/No substitutions/);
    await shot('menu-change');
    await press('Change');await label('New sitting').selectOption('olive-21-1130');
    await press('Review change');await press('Confirm change');
    assert.match(await card.innerText(),/11:30 AM/);
    assert.equal((await current()).deposit_paid_cents,15000);
    assert.match((await current()).dietary_note,/celiac/);
    await shot('brunch');
    await page.goto('about:blank');
    await page.setViewportSize({width:390,height:844});
    await seed('conservatory','14','2027-02-20','marigold');
    await label('Contact email').fill('tomas@example.test');
    assert.match(await page.locator('body').innerText(),/7:00 PM Central/);
    await shot('conservatory');
    await press('Confirm reservation');
    assert.equal((await current()).deposit_paid_cents,42000);
    await press('Change contact email');
    await label('New contact email').fill('work@example.test');
    await press('Send code');await press('Enter code');
    assert.equal(await button('Change').count(),0);
    await shot('pending');
    await press('Cancel email change');
    await press('Change contact email');
    await label('New contact email').fill('marisol@example.test');
    await press('Send code');await press('Enter code');
    const sms=(await snap()).snapshot.data.notices.at(-1);
    await label('Verification code').fill(sms.text.match(/\b\d{6}\b/)[0]);
    await press('Verify email');
    assert.equal((await current()).contact_email,'marisol@example.test');
    assert.equal(await button('Change').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('contact');
    assert.deepEqual(errors,[]);
    console.log('PASS: held brunch with dietary note and deposit, Central time, email change, cancellation and verification');
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-850));await shot('failure');throw e;}
  finally{await browser.close();await infra.close();await host.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
