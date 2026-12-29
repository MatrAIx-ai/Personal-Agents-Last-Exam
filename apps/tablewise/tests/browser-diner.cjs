'use strict';

// The browser owns all diner actions. A separate Agent MCP client reads them
// back. The Infra client only simulates the restaurant and payment provider.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');

async function run(){
  const root=path.resolve(__dirname,'../../..'),runtime=process.env.PALE_RUNTIME_ROOT||path.join(root,'runtime');
  const registry=path.resolve(__dirname,'../registry.json'),run='diner-ui';
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tablewise-diner-'));
  const out=path.join(process.env.TABLEWISE_ARTIFACT_DIR||path.join(root,'.artifacts'),'tablewise-diner');
  fs.mkdirSync(out,{recursive:true});
  const host=await require(path.join(runtime,'web/server.cjs')).start({app:'tablewise',registry,run,stateDir});
  const {Client}=require(path.join(runtime,'client.cjs'));
  const infra=new Client('tablewise','infra',run,stateDir,'restaurant',{registry});
  const reader=new Client('tablewise','agent',run,stateDir,'diner-readback',{registry});
  let browser,page,seq=0;
  const errors=[],checks={};
  const account=async()=>{
    const result=await reader.call('tablewise.diner.get');
    assert.equal(result.status,'ok',result.message);
    return result.diner;
  };
  const event=async(name,payload)=>{
    const {snapshot,version}=await infra.call('env.snapshot');
    const result=await infra.call('env.apply_event',{expected_version:version,event:{
      at:snapshot.virtual_now,event_id:'diner-ui-'+ ++seq,operation:'dining.'+name,payload
    }});
    assert.equal(result.status,'committed',result.message);
  };
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
    'Horizontal overflow at '+new URL(page.url()).hash);
  const ready=()=>page.locator('#app[aria-busy=false]').waitFor();
  const reload=async()=>{await page.reload();await ready();};
  const click=async control=>{await control.click();await ready();};
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
  const press=(name,scope=page)=>click(button(name,scope));
  const label=(name,scope=page)=>scope.getByLabel(name,{exact:true});
  const select=(name,scope)=>scope.getByRole('combobox',{name,exact:true});
  const menu=async name=>{
    await page.locator('header summary[aria-label="My profile"]').click();
    await press(name,page.locator('header .flyout'));
  };
  const accountPage=async name=>{
    await press(name,page.locator('.tw-menu'));
    await page.locator('.tw-panel').getByRole('heading',{level:1,name,exact:true}).waitFor();
  };
  try{
    await Promise.all([reader.initialize(),infra.initialize()]);
    browser=await require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium.launch({
      headless:true,channel:process.env.PLAYWRIGHT_CHANNEL
    });
    page=await browser.newPage({viewport:{width:1280,height:900}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    const dialog=page.getByRole('dialog'),panel=page.locator('.tw-panel');
    const initial=await account();
    await page.goto(host.accessUrl);
    await press('Sign in',page.locator('header'));
    await press('Continue as '+initial.profile.name,dialog);
    await menu('My profile');
    await label('Primary dining location').fill('West Hollywood');
    await label('Dietary preferences').fill('Vegetarian');
    await press('Save changes');
    await reload();
    assert.equal(await label('Primary dining location').inputValue(),'West Hollywood');
    const profile=(await account()).profile;
    assert.equal(profile.dietary,'Vegetarian');
    assert.equal(profile.location,'West Hollywood');
    checks.profile='persisted on reload and MCP';
    await shot('profile');

    await accountPage('Notifications');
    await label('Requests to review a meal').uncheck();
    await label('Updates from saved restaurants').check();
    await press('Save preferences');
    const preferences=(await account()).preferences;
    assert.equal(preferences.review_requests,false);
    assert.equal(preferences.restaurant_news,true);
    checks.preferences=preferences;

    await accountPage('My reviews');
    await click(button('Write a review',panel).first());
    for(const group of ['Overall','Food','Service','Ambience','Value']){
      await dialog.getByRole('radio',{name:group+' 5 stars',exact:true}).check();
    }
    const message='The seasonal menu was delicious. Our server checked on the allergies.';
    await label('Tell us about your experience',dialog).fill(message);
    await shot('review-editor');
    await press('Publish review',dialog);
    assert.equal(await panel.locator('.tw-quote').innerText(),message);
    await press('Edit review',panel);
    await dialog.getByRole('radio',{name:'Value 4 stars'}).check();
    await press('Update review',dialog);
    const reviews=(await account()).reviews;
    assert.equal(reviews.length,1);
    assert.equal(reviews[0].value,4);
    assert.equal(reviews[0].text,message);
    checks.review={visit:reviews[0].id,reviews:reviews.length,edited_value:reviews[0].value};
    await shot('reviews');
    await click(panel.locator('.tw-item').first().getByRole('button').first());
    await label('Search reviews').fill('seasonal menu was delicious');
    await page.locator('.reviews-list').getByText(message,{exact:true}).waitFor();
    await menu('Past reservations');
    await button('Edit review',page.locator('[data-history="'+reviews[0].id+'"]')).waitFor();
    await menu('My reviews');

    await accountPage('Dining rewards');
    await click(button('Redeem',panel).first());
    await press('Confirm redemption',dialog);
    const rewards=await account();
    assert.equal(rewards.rewards.length,1);
    assert.equal(rewards.points,initial.points-initial.offers[0].points);
    checks.rewards={before:initial.points,after:rewards.points};
    await shot('rewards');

    await accountPage('Payment methods');
    await press('Add payment method',panel);
    const card=initial.available_cards[0];
    await select('Choose a test card',dialog).selectOption(card.id);
    await press('Add card',dialog);
    await press('Make default',panel);
    assert.deepEqual((await account()).cards[0],card);
    await shot('payment-methods');

    await page.setViewportSize({width:390,height:844});
    await accountPage('Gift cards');
    await fit();
    assert.ok(await page.locator('.tw-menu-item[aria-current="page"]').evaluate(current=>{
      const rect=current.getBoundingClientRect();
      return rect.left>=0&&rect.right<=innerWidth;
    }),'Active account page must remain visible on mobile');
    assert.equal(await select('Payment method',panel).inputValue(),card.id);
    await label('Recipient name').fill('Sam');
    await label('Recipient email').fill('sam@example.test');
    await label('Personal message (optional)').fill('Happy birthday!');
    await press('Review gift');
    assert.ok((await dialog.innerText()).includes(card.label));
    assert.equal((await account()).gifts[0].status,'preview');
    await shot('gift-review-mobile');
    await press('Place gift order',dialog);
    await panel.getByText('Payment pending',{exact:true}).waitFor();
    const gift=(await account()).gifts[0];
    assert.equal(gift.status,'pending');
    assert.equal(gift.card_id,card.id);
    assert.equal(gift.amount_cents,5000);
    await event('gift_issued',{id:gift.id,amount_cents:gift.amount_cents,card_id:card.id,source_ref:'diner-ui-receipt'});
    await reload();
    await panel.getByText('Issued',{exact:true}).waitFor();
    assert.equal((await account()).gifts[0].status,'issued');
    checks.gift={previewed:true,order:gift.status,provider:(await account()).gifts[0].status};
    await fit();
    await shot('gift-issued-mobile');
    await accountPage('Payment methods');
    await click(button('Remove',panel).first());
    await press('Remove card',dialog);
    assert.deepEqual((await account()).cards,initial.cards);
    checks.cards='added, preferred, used and removed';
    await fit();

    const {workspace,now}=await reader.call('tablewise.workspace.get');
    const slot=workspace.slots.find(s=>Date.parse(s.starts_at)>Date.parse(now)&&!s.experience&&!s.room&&
      s.capacity-s.external_booked_seats>=2&&(!s.party_sizes||s.party_sizes.includes(2)));
    const venue=workspace.venues.find(v=>v.id===slot.venue_id);
    const inventory=external_booked_seats=>event('inventory_changed',{
      slot_id:slot.id,external_booked_seats,source_ref:'venue-update'
    });
    await inventory(slot.capacity);
    await page.goto(host.url+'/#venue/'+venue.id);
    await click(button('Save '+venue.name).first());
    assert.deepEqual((await account()).saved,[venue.id]);
    await menu('Saved restaurants');
    await fit();
    await shot('saved-mobile');
    await press(venue.name,panel);
    await click(button('Notify me').first());
    await label('Date',dialog).fill(slot.starts_at.slice(0,10));
    await label('Time',dialog).fill(slot.starts_at.slice(11,16));
    await label('Party size',dialog).fill('2');
    await select('Time range',dialog).selectOption('0');
    await press('Set alert',dialog);
    await panel.getByText('Watching for a table').waitFor();
    assert.deepEqual((await account()).alerts[0].matches,[]);
    await inventory(0);
    await reload();
    await panel.getByText('Tables available',{exact:true}).waitFor();
    const {matches}=(await account()).alerts[0];
    assert.deepEqual(matches,[slot.id]);
    await fit();
    await shot('notification-mobile');
    await label('Table availability alerts').uncheck();
    await press('Save preferences',panel);
    await panel.getByText('Availability alerts paused').waitFor();
    await label('Table availability alerts').check();
    await press('Save preferences',panel);
    await panel.getByText('Tables available',{exact:true}).waitFor();
    await press('Remove alert',panel);
    assert.deepEqual((await account()).alerts,[]);
    checks.alert={matches,removed:true};
    await accountPage('Saved restaurants');
    await press('Unsave '+venue.name,panel);
    assert.deepEqual((await account()).saved,[]);
    checks.saved='added and removed';
    await menu('Sign out');
    await button('Sign in',page.locator('header')).waitFor();
    await page.goto(host.url+'/#profile');
    await page.locator('#view').getByRole('button',{name:'Sign in'}).waitFor();
    assert.equal(await label('Dietary preferences').count(),0);
    assert.deepEqual(errors,[]);
    fs.rmSync(path.join(out,'failure.png'),{force:true});
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,errors},null,2)+'\n');
    console.log('PASS: signed-in account pages, independent MCP readback, restaurant availability and local gift issuance.');
  }catch(error){
    if(page){
      console.error(errors,(await page.locator('body').innerText()).slice(0,1000));
      await shot('failure');
    }
    throw error;
  }finally{
    await browser?.close();
    await reader.close();await infra.close();await host.close();
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
