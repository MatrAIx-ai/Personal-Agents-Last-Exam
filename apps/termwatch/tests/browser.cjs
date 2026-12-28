'use strict';
// Run on the public Host. Use the separate Infra client for scenario
// events, and an independent Agent process for all saved-state checks.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const pw = require('playwright');
const {launch,read,seed,sha} = require('../scripts/host.cjs');
const browserName = process.env.BROWSER || 'chromium';
const shots = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null;
// Playwright 1.56.1 injects an inline stylesheet on every WebKit screenshot.
// The Host rejects it. Use that engine for interaction-only replays.
if (shots && browserName==='webkit') throw Error('Omit SHOTS for WebKit. Use Chromium for the image sequence.');
if (shots) fs.mkdirSync(shots,{recursive:true});
const viewport={width:1280,height:900};
const digest=x=>sha(JSON.stringify(x));
const version=s=>({epoch:s.epoch,revision:s.revision});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function flow(browser,full) {
  const run=full?'termwatch-full':'termwatch-smoke';
  const h=await launch(run);
  const seedData=seed({full});
  const target=full?'2567952526':'demo1';
  const original=seedData.data.revisions.find(r=>r.id===target);
  const snap=h.snapshot;
  const button=name=>page.getByRole('button',{name,exact:true});
  const link=name=>page.getByRole('link',{name,exact:true});
  const text=async t=>page.getByText(t,{exact:false}).first().waitFor({state:'visible'});
  const errors=[], network=[], calls=[], actions=[], checks=[],pending=new Set();
  const verify=(description,ok=true)=>{assert.ok(ok,description);checks.push(description);};
  const context=await browser.newContext({viewport,deviceScaleFactor:1,timezoneId:'Asia/Kolkata',locale:'en-US'});
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  let origin;
  let drop=false;
  let fault=false;
  let stage='starting';
  let baseline;
  let lastAction=0;
  const get=async (op,args={})=>{
    const result=await h.agent.call('termwatch.'+op,args);
    assert.equal(result.status,'ok');
    calls.push({actor:'independent reader',tool:'termwatch.'+op,args,status:result.status,version:result.version,
      observed:op==='diff'?{change:result.change,latest:result.latest}:op==='history'?{item:result.item,terms:result.terms}:
        {active:result.catalog.map(i=>i.id)}});
    return result;
  };
  const status=async()=>{
    const s=await snap();
    return {version:version(s),clock:s.virtual_now,hash:digest(s.data),edits:s.data.revisions.length,
      marks:s.data.patrols.length,watches:s.data.watches.length};
  };
  const waitView=async title=>{
    await page.locator('h1').filter({hasText:title}).waitFor();
    await page.locator('#page[aria-busy=false]').waitFor();
  };
  async function open(route,title) {
    await page.goto(origin+'/#/'+route);
    await waitView(title);
  }
  async function step(id,description,expected) {
    stage=id;
    await page.locator('#page[aria-busy=false]').waitFor();
    const heading=await page.locator('h1').innerText();
    assert.equal(await page.title(),heading+' · Termwatch',id);
    await Promise.all([...pending]);
    const state=await status();
    const image=full && shots ? id+'.jpg' : null;
    if (image) await page.screenshot({path:path.join(shots,image),type:'jpeg',quality:81,caret:'initial'});
    actions.push({id,description,expected,route:new URL(page.url()).hash,screen:await page.title(),
      observed:(await page.locator('dialog[open],#feedback .message,main .bad').allInnerTexts()).map(x=>x.slice(0,250)),
      image,before:actions.at(-1)?.after||baseline,after:state,call_range:[lastAction,calls.length]});
    lastAction=calls.length;
  }
  async function unchanged(pre) {assert.deepEqual(await status(),pre);}
  async function inject(event) {
    const pre=await status();
    const args={expected_version:pre.version,event};
    const r=await h.infra.call('env.apply_event',args);
    assert.equal(r.status,'committed');
    assert.deepEqual((await h.infra.call('env.event_status',{event_id:event.event_id})).receipt,r);
    calls.push({actor:'infra',tool:'env.apply_event',args,status:r.status,version:r.version});
    return r;
  }
  async function advance(to,key) {
    const args={expected_version:(await status()).version,virtual_now:to,request_id:key};
    const r=await h.infra.call('env.advance_time',args);
    assert.equal(r.status,'committed');
    calls.push({actor:'infra',tool:'env.advance_time',args,status:r.status,version:r.version});
  }
  async function outside(name,params) {
    const args={...params,expected_version:(await status()).version};
    const r=await h.agent.call('termwatch.'+name,args);
    assert.equal(r.status,'committed');
    calls.push({actor:'second agent',tool:'termwatch.'+name,args,status:r.status,version:r.version});
    return r;
  }
  const record=async response=>{
    const req=response.request(),url=new URL(response.url());
    if (url.pathname!=='/api/call') return;
    const body=req.postDataJSON();
    const entry={actor:'browser',tool:body.name,args:body.arguments};
    calls.push(entry);
    entry.http=response.status();
    if (response.status()!==200) return;
    try {
      const result=await response.json();
      Object.assign(entry,{status:result.status,version:result.version,total:result.total,duplicate:result.duplicate,
        target:result.id||result.change?.id,request_id:result.request_id,
        committed:result.status==='committed'?result:undefined});
    } catch { entry.body='Navigation interrupted response observation'; }
  };
  const editTarget = full ? seedData.data.revisions.find(r=>r.id==='2547042583') : null;
  const peerEdit={event_id:'during-preview',operation:'termwatch.peer_edit',at:seedData.virtual_now,
    payload:full?{item:'Q90',language:editTarget.language,field:'label',before:editTarget.after,after:'पैरिस',actor:'peer3'}:
      {...read('examples/scenario.json').payload}};
  const openDiff=async()=>open('diff?id='+target,'Difference between revisions');
  const search=async query=>{
    await page.getByRole('searchbox').fill(query);
    await button('Search').click();
    await waitView('Search results');
  };

  try {
    assert.equal((await h.load(seedData)).status,'ready');
    const web=await h.web();
    origin=web.url;
    page.on('pageerror',e=>errors.push('page '+e.message));
    page.on('console',e=>{
      if(e.type()==='error') {
        // A deliberate dropped response and the direct denied probes below
        // may produce browser console messages. Keep their count and text.
        const message=e.text().replaceAll(origin,'[host]').split('#access=')[0];
        if (fault && /Failed to load resource|connection was lost|Load failed|NS_BINDING_ABORTED|net::ERR_FAILED|request failed/i.test(message)) network.push(message);
        else errors.push('console '+message);
      }
    });
    page.on('request',r=>{if (!r.url().startsWith(origin+'/')) errors.push('unexpected external request');});
    page.on('response',r=>{
      if (r.status()>=400 && !fault) errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname);
      const p=record(r);
      pending.add(p);
      p.finally(()=>pending.delete(p));
    });
    page.on('requestfailed',r=>{
      const message=new URL(r.url()).pathname+' '+r.failure()?.errorText;
      if (fault) network.push(message);
      else errors.push('request '+message);
    });
    // Abort the response *after* Core commits and record only business data.
    await page.route('**/api/call',async route=>{
      const args=route.request().postDataJSON();
      if (!drop || args.name!=='termwatch.undo') return route.continue();
      drop=false;
      const persisted=await (await route.fetch()).json();
      assert.equal(persisted.status,'committed');
      calls.push({actor:'browser',tool:args.name,args:args.arguments,committed:persisted,status:'reply dropped after commit'});
      await route.abort('failed');
    });
    baseline=await status();
    await page.goto(web.accessUrl);
    await waitView('Recent changes');
    verify('Access token was removed from the location',!page.url().includes('access='));
    assert.equal(await page.locator('.revision').count(),Math.min(25,seedData.data.revisions.length));
    await step('01-feed','Open Recent changes.','Newest edits have invented editor names, per-revision status and diff links.');
    const names=await page.locator('.editor').allInnerTexts();
    assert.ok(names.length && names.every(n=>seedData.binding.people.some(p=>p.name===n)));
    if (full) {
      await page.getByLabel('Rows per page').selectOption('10');
      await text('1–10 of 360');
      await link('Next →').click();
      await text('11–20 of 360');
      await page.reload();
      await text('11–20 of 360');
      await link('← Previous').click();
      await text('1–10 of 360');
      await page.getByLabel('Rows per page').selectOption('50');
      await text('1–50 of 360');
      await page.getByLabel('Rows per page').selectOption('25');
      await text('1–25 of 360');
      verify('Page size and pagination survive reload and reverse navigation');
    }
    await page.locator('.legend summary').click();
    await page.locator('.legend summary').click();
    await page.locator('[name=item]').selectOption('Q90');
    await page.locator('[name=language]').selectOption(original.language);
    await page.locator('[name=field]').selectOption(original.field);
    await page.locator('[name=review]').selectOption('open');
    await page.locator('.dates summary').click();
    await page.locator('[name=from]').fill('2026-11-01');
    await page.locator('[name=until]').fill('2026-11-30');
    await button('Apply filters').click();
    await text('1–1 of 1');
    assert.equal(await page.locator('.revision').count(),1);
    await step('02-filter','Limit to Paris, the selected language and field, unreviewed in November 2026.','Exactly the target edit remains.');
    await page.locator('.revision').first().getByText('hist',{exact:true}).click();
    await waitView('Revision history');
    await step('03-history','Choose hist.','Paris history includes other languages and a link for each diff.');
    await link('Current terms').click();
    await text('Current tracked terms');
    await page.goBack();
    await page.locator('summary').filter({hasText:'Filter revisions'}).waitFor();
    await page.goForward();
    await text('Current tracked terms');
    await page.getByText(original.after,{exact:true}).first().click();
    await waitView('Difference between revisions');
    await link('View history').click();
    await page.locator('summary').filter({hasText:'Filter revisions'}).click();
    await page.locator('[name=language]').selectOption(original.language);
    await button('Apply filters').click();
    await text('1–1 of 1');
    await link('Clear filters').click();
    await page.locator('.revision').first().waitFor();
    await page.locator('.revision a[href="#/diff?id='+target+'"]').last().click();
    await waitView('Difference between revisions');
    await page.getByText('Browse item history',{exact:true}).click();
    await link('See all revisions').click();
    await waitView('Revision history');
    await openDiff();
    if (full) {
      await link('← Older edit').click();
      await link('Newer edit →').waitFor();
      await link('Newer edit →').click();
      await text('Revision '+target);
    }
    await page.reload();
    await waitView('Difference between revisions');
    assert.equal(await page.locator('.old .termtext').innerText(),original.before);
    assert.equal(await page.locator('.new .termtext').innerText(),original.after);
    await unchanged(baseline);
    verify('Names, item/term/status/date filters, history links, back, forward, deep link, reload and UTF-8 sides');
    await step('04-diff','Read the old and new values and check current terms.','Target matches the seed. No writes.');

    stage='double-click patrol';
    await button('Mark as patrolled').dblclick();
    await button('Confirm patrol').waitFor();
    await sleep(815);
    await unchanged(baseline);
    assert.equal(await button('Confirm patrol').isEnabled(),true);
    await step('05-patrol-dialog','Double-click Mark as patrolled. Wait until the guard expires.','One confirmation is visible. The target still has no mark.');
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({state:'hidden'});
    await unchanged(baseline);
    await button('Mark as patrolled').click();
    await page.getByRole('dialog').getByText('Cancel',{exact:true}).click();
    await unchanged(baseline);
    await step('06-patrol-cancel','Dismiss with Escape, reopen and cancel.','No status change.');
    await button('Mark as patrolled').click();
    const peerEvent={event_id:'peer-review',operation:'termwatch.peer_patrol',at:seedData.virtual_now,
      payload:{revision:target,actor:'peer1'}};
    await inject(peerEvent);
    await button('Confirm patrol').click();
    await text('Another change was saved');
    await text('Patrolled by '+seedData.binding.people[1].name);
    assert.equal((await get('diff',{id:target})).change.patrol.actor,'peer1');
    assert.equal((await status()).marks,baseline.marks+1);
    await step('07-peer','Let a peer patrol before clicking Confirm patrol.','The form is stale. Refresh shows the single peer mark and unchanged text.');
    verify('Double click, Escape, Cancel and a patrol race cannot add a second mark');

    const beforeUndo=await status();
    await link('Preview undo').dblclick();
    await waitView('Undo change');
    await sleep(740);
    await unchanged(beforeUndo);
    await step('08-undo-preview','Double-click Preview undo.','Only the inverse appears. The changed term becomes the left side.');
    await button('Review correction').click();
    await text('Enter a reason');
    await step('09-reason-required','Leave the reason empty and press Review correction.','The form requires a reason and writes nothing.');
    const reason='Restore the previous term after reviewing this edit';
    const fill=async value=>page.locator('input[name=reason]').fill(value);
    await fill('First draft');
    await fill(reason);
    await button('Review correction').dblclick();
    await button('Confirm undo').waitFor();
    await sleep(780);
    await unchanged(beforeUndo);
    await step('10-undo-dialog','Edit the reason. Double-click Review correction.','The confirmation stays open. No new revision.');
    await button('Cancel').click();
    assert.equal(await page.locator('input[name=reason]').inputValue(),reason);
    await link('Cancel').click();
    await waitView('Difference between revisions');
    await unchanged(beforeUndo);
    await step('11-undo-cancel','Cancel the dialog and return to the original diff.','No revision was created.');
    await link('Preview undo').click();
    await waitView('Undo change');
    await fill(reason);
    await button('Review correction').click();
    await inject(peerEdit);
    await button('Confirm undo').click();
    await waitView('Review required');
    await text('Another change was saved');
    assert.equal(await page.locator('input[name=reason]').inputValue(),reason);
    assert.equal((await status()).edits,beforeUndo.edits+1);
    await step('12-undo-stale','A second editor changes a different term. Confirm the old preview.','No undo commits. The reason stays visible and the preview must be regenerated.');
    await button('Refresh preview').click();
    await waitView('Undo change');
    assert.equal(await page.locator('input[name=reason]').inputValue(),reason);
    await step('13-undo-fresh','Refresh the preview after the conflict.','The inverse and saved reason are ready for another review.');
    await button('Review correction').click();
    drop=true;fault=true;
    await button('Confirm undo').click();
    await button('Retry same request').waitFor();
    const committed=await status();
    assert.equal(committed.edits,beforeUndo.edits+2);
    await step('14-lost-reply','Confirm again. Drop the browser response after the server commits.','The dialog reports uncertainty and offers the identical retry.');
    await button('Retry same request').click();
    await text('Correction saved as a new revision.');
    await waitView('Difference between revisions');
    await unchanged(committed);
    await sleep(100);
    fault=false;
    const repaired=(await snap()).data.revisions.at(-1);
    const id=repaired.id;
    const replica=(await get('diff',{id})).change;
    assert.equal(replica.target,target);
    assert.equal(replica.reason,reason);
    assert.equal(replica.patrol,null);
    assert.equal(replica.after,original.before);
    assert.equal((await get('diff',{id:target})).change.patrol.actor,'peer1');
    assert.ok((await get('history',{id:'Q90'})).terms.some(t=>t.value===peerEdit.payload.after));
    await step('15-undo-saved','Retry the identical payload. Read from a separate MCP process.','One linked inverse, the other term and the original peer mark all persist.');
    const retries=calls.filter(c=>c.tool==='termwatch.undo').slice(-2);
    assert.deepEqual(retries[0].args,retries[1].args);
    assert.equal(retries[1].duplicate,true);
    await page.goBack();
    await text('A later revision wrote this term');
    assert.equal(await page.locator('input[name=reason]').count(),0);
    await page.goForward();
    await text(reason);
    await page.reload();
    await text(reason);
    assert.equal((await page.locator('.new .termtext').innerText()),original.before);
    await link('View the edit this undid').click();
    await text('A later revision wrote this term');
    await step('16-superseded','Go back to the original edit.','It retains its mark. A later revision prevents a second undo.');
    await link('View latest revision').click();
    await text('Local undo');
    await button('Mark as patrolled').click();
    await button('Confirm patrol').waitFor();
    await step('16b-local-dialog','Open the latest revision and choose Mark as patrolled.','The confirmation identifies the new edit and its two values.');
    await button('Confirm patrol').click();
    await text('Review recorded');
    assert.equal((await get('diff',{id})).change.patrol.actor,'owner');
    assert.equal((await status()).marks,baseline.marks+2);
    await step('17-patrolled','Confirm a patrol on the new revision.','The new revision alone gains a volunteer mark.');
    verify('Stale previews retain reasons. Two independent reads confirm a single undo after response loss');
    // Private settings and exact expiry
    await search('No such place');
    await text('No matching places');
    await link('Show all places').click();
    await waitView('Places');
    await search('q90');
    await text('1–1 of 1');
    await button('Watch Paris').waitFor();
    const preWatch=await status();
    await step('18-place','Search for q90.','Only Paris matches, with the hollow star.');
    const duration=()=>page.locator('select[name=duration]');
    const expiry=()=>page.locator('input[name=expires]');
    await button('Watch Paris').click();
    await duration().selectOption('timed');
    await expiry().fill('2025-01-01T03:00');
    await button('Save watch').click();
    await text('Choose a UTC time after');
    await unchanged(preWatch);
    await step('19-invalid','Choose a date earlier than the simulated clock.','No save, with a visible validation error.');
    await duration().selectOption('permanent');
    await button('Save watch').click();
    await button('Confirm watch').waitFor();
    await step('20-watch-preview','Choose a permanent watch and press Save watch.','Confirm or cancel the private setting.');
    await button('Cancel').click();
    await unchanged(preWatch);
    await button('Watch Paris').click();
    await button('Save watch').click();
    await button('Confirm watch').click();
    await text('Watch saved for Paris');
    await button('Edit watch Paris').waitFor();
    assert.equal((await get('history',{id:'Q90'})).item.watch.expires,null);
    await step('21-watch-saved','Save and confirm a permanent watch.','The star is filled. A separate client sees permanent expiry.');
    await link('★ Watchlist').click();
    await waitView('Watchlist');
    await page.reload();
    await button('Edit watch Paris').waitFor();
    await step('22-watchlist','Open Watchlist and reload.','The active row survives reload with its edits.');
    const preChange=await status();
    await button('Edit watch Paris').click();
    await duration().selectOption('week');
    await button('Save watch').click();
    await button('Cancel').click();
    await unchanged(preChange);
    await step('23-cancel-setting','Propose a one-week expiry and cancel.','The watch is still permanent.');
    await button('Edit watch Paris').click();
    await duration().selectOption('week');
    await button('Save watch').click();
    const externalExpiry=new Date(Date.parse(seedData.virtual_now)+180250).toISOString();
    await outside('watch',{id:'Q90',expires:externalExpiry,request_id:'another-tab'});
    await button('Confirm watch').click();
    await text('Another change was saved');
    assert.equal((await get('history',{id:'Q90'})).item.watch.expires,externalExpiry);
    await step('24-watch-stale','Change the watch in another process before confirming.','Stale edit blocked. The other expiry remains.');
    const precise=await status();
    await button('Edit watch Paris').click();
    assert.equal(new Date(await expiry().inputValue()+'Z').toISOString(),externalExpiry);
    await button('Save watch').click();
    await text('.250 UTC');
    await button('Confirm watch').click();
    await text('This watch already has that expiry.');
    await unchanged(precise);
    const deadline=new Date(Date.parse(seedData.virtual_now)+3600000).toISOString();
    await button('Edit watch Paris').click();
    await duration().selectOption('timed');
    await expiry().fill(deadline.slice(0,19).replace(/:00$/,''));
    await step('25-new-expiry','Choose an explicit UTC timestamp one hour ahead.','The field contains the new time.');
    await button('Save watch').click();
    await button('Confirm watch').click();
    await text('Watch saved for Paris');
    assert.equal((await get('history',{id:'Q90'})).item.watch.expires,deadline);
    await advance(new Date(Date.parse(deadline)-1).toISOString(),'last-millisecond');
    await button('Refresh').click();
    await text('.999 UTC');
    await button('Edit watch Paris').waitFor();
    await step('26-last-instant','Refresh one millisecond before expiry.','Paris is still watched.');
    await advance(deadline,'exact-expiry');
    await button('Refresh').click();
    await button('Edit watch Paris').waitFor({state:'detached'});
    assert.ok(!(await get('watchlist')).catalog.some(i=>i.id==='Q90'));
    assert.equal((await get('diff',{id})).change.patrol.actor,'owner');
    await step('27-expired','Advance to exact expiry and refresh.','Paris leaves the active list. The mark and edit history survive.');
    await link('Watch history').click();
    await text('Your private settings');
    await page.locator('[name=item]').selectOption('Q90');
    await button('Apply filters').click();
    await text('1–'+(full?4:3)+' of '+(full?4:3));
    assert.equal(await page.locator('tbody').getByText('Paris (Q90)',{exact:true}).count(),full?4:3);
    await step('28-watch-history','Filter watch history to Paris.','Expiry preserves the earlier actions and the place name.');
    await link('Watched changes').click();
    await text('Activity on watched items');
    await link('Find places').click();
    await waitView('Places');
    await search('Paris');
    await button('Watch Paris').click();
    await duration().selectOption('week');
    await button('Save watch').click();
    await button('Confirm watch').click();
    await text('Watch saved for Paris');
    assert.equal(Date.parse((await get('history',{id:'Q90'})).item.watch.expires),Date.parse(deadline)+604800000);
    await button('Edit watch Paris').click();
    await duration().selectOption('remove');
    await button('Remove watch').click();
    await step('29-remove-dialog','Start a one-week watch, then choose Remove watch.','Removal needs confirmation.');
    await button('Confirm removal').click();
    await text('Removed Paris');
    await button('Watch Paris').waitFor();
    assert.equal((await get('history',{id:'Q90'})).item.watch,null);
    await step('30-unwatched','Confirm removal.','The star clears. The change history still exists.');
    verify('Search, private changes, cancellation, stale settings, precise UTC expiry and removal');

    // Refresh, inline content, direct navigation and small screens
    await link('Paris').click();
    await waitView('Revision history');
    const html='<b data-test="term">Untrusted text</b>';
    await inject({event_id:'plain-text',at:deadline,operation:'termwatch.peer_edit',
      payload:{item:original.item,field:original.field,language:original.language,before:original.before,after:html,actor:'peer3'}});
    await button('Refresh').click();
    await text(html);
    assert.equal(await page.locator('[data-test=term]').count(),0);
    await step('31-plain','Inject a peer edit containing literal markup and refresh.','The first item in history displays the markup as text.');
    await page.locator('.revision').first().getByText('diff',{exact:true}).click();
    await waitView('Difference between revisions');
    assert.equal(await page.locator('.new .termtext').innerText(),html);
    assert.equal(await page.locator('[data-test=term]').count(),0);
    await step('31b-plain-diff','Open that peer edit from the top row.','The right-hand diff cell also contains the literal markup.');
    await page.locator('[name=theme][value=dark]').check();
    await page.locator('[name=width][value=wide]').check();
    await page.locator('[name=size][value=large]').check();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'17px');
    await page.locator('[name=size][value=small]').check();
    await page.locator('[name=size][value=standard]').check();
    await page.locator('[name=width][value=standard]').check();
    await page.locator('[name=theme][value=light]').check();
    await page.locator('.brand').click();
    await waitView('Recent changes');
    await link('Browse places').click();
    await waitView('Places');
    await link('Watchlist').click();
    await waitView('Watchlist');
    await page.locator('header').getByText('Places',{exact:true}).click();
    await waitView('Places');
    await page.locator('header').getByText('Recent changes',{exact:true}).click();
    await waitView('Recent changes');
    const rtl=seedData.data.revisions.find(r=>r.after && /[\u0600-\u06ff]/.test(r.after));
    assert.ok(rtl);
    await page.setViewportSize({width:390,height:844});
    const fits=async name=>{
      const widths=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(widths[0]<=widths[1]+1,name+' overflows '+widths.join(' / '));
    };
    for (const [path,title] of [['changes','Recent changes'],['items','Places'],['watchlist','Watchlist'],
      ['history?id=Q90','Revision history'],['undo?id='+id,'Unable to open this view'],['diff?id='+rtl.id,'Difference between revisions']]) {
      await open(path,title);
      await fits(path);
    }
    assert.equal(await page.locator('.new .termtext bdi').getAttribute('dir'),'auto');
    await step('32-mobile','Open a right-to-left term at 390 × 844.','Both sides are readable, with no page-wide horizontal overflow.');
    await page.locator('.heading button').click();
    await page.getByRole('dialog').waitFor();
    await fits('watch dialog');
    await button('Cancel').click();
    await page.setViewportSize(viewport);
    verify('User text is inert. Direct links, mobile layout, right-to-left text and reading controls work');

    // A second path through response loss. Reread the actual diff rather than replaying.
    await open('diff?id='+id,'Difference between revisions');
    await link('View latest revision').click();
    await page.locator('.new .termtext').getByText(html,{exact:true}).waitFor();
    assert.equal(await page.locator('.new .termtext').innerText(),html);
    const peer=(await snap()).data.revisions.at(-1);
    await link('Preview undo').click();
    await waitView('Undo change');
    await fill('Remove the test markup');
    await button('Review correction').click();
    drop=true; fault=true;
    await button('Confirm undo').click();
    await button('Close and check state').waitFor();
    const recovered=await status();
    await button('Close and check state').click();
    await text('Outcome unknown');
    await text('A later revision wrote this term');
    await step('32b-lost-check','Undo the peer markup, drop the reply and choose Close and check state.','The original diff is superseded and offers a link to the latest edit.');
    await link('View latest revision').click();
    await text('Remove the test markup');
    await unchanged(recovered);
    const clean=(await snap()).data.revisions.at(-1);
    assert.equal(clean.target,peer.id);
    assert.equal(clean.after,original.before);
    assert.equal((await get('diff',{id:clean.id})).change.target,peer.id);
    await sleep(120);
    fault=false;
    await step('33-reconcile','Follow the latest revision.','One saved inverse appears even without a retry.');
    await link('Preview undo').click();
    await waitView('Undo change');
    await fill('Restore the peer edit for the test');
    await button('Review correction').click();
    await button('Confirm undo').click();
    await text('Correction saved as a new revision.');
    assert.equal((await page.locator('.new .termtext').innerText()),html);
    const redo=(await snap()).data.revisions.at(-1);
    assert.equal(redo.target,clean.id);
    assert.equal(redo.after,peer.after);
    await step('34-redo','Preview and confirm the inverse of that local undo.','The original peer value returns as plain text on a new, linked revision.');
    verify('A lost response can be reconciled by reading the original diff. Undoing an undo is a new edit');

    // Permissions and reset are checked from outside the business page.
    const afterWrites=await snap();
    const reset=await h.infra.call('env.reset',{expected_version:version(afterWrites),profile:'scenario'});
    assert.equal(reset.status,'ready');
    assert.deepEqual((await snap()).data,seedData.data);
    assert.equal((await snap()).virtual_now,seedData.virtual_now);
    calls.push({actor:'infra',tool:'env.reset',args:{expected_version:version(afterWrites),profile:'scenario'},status:reset.status,version:reset.version});
    await openDiff();
    await text('This account cannot patrol or undo');
    assert.equal(await button('Mark as patrolled').count(),0);
    assert.equal(await link('Preview undo').count(),0);
    await step('35-restricted','Reset into the watch-only policy.','The original diff returns with public actions disabled and an explanation.');
    fault=true;
    await open('undo?id='+target,'Unable to open this view');
    await text('current session cannot');
    await step('36-denied','Open an undo URL with the watch-only account.','Host denies the direct call. The view reports a permission error.');
    const restricted=await status();
    const denials=await page.evaluate(async id=>{
      const {csrf}=await (await fetch('/session')).json();
      const codes={};
      for (const name of ['env.snapshot','env.load_seed','env.apply_event','env.reset','termwatch.patrol','termwatch.undo']){
        codes[name]=(await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-PALE-CSRF':csrf},
          body:JSON.stringify({name,arguments:{id}})})).status;
      }
      for (const file of ['/fixtures/evaluation.json','/src/model.cjs','/evidence/data/coverage.json','/api/snapshot']) {
        codes[file]=(await fetch(file)).status;
      }
      return codes;
    },target);
    assert.ok(Object.entries(denials).every(([k,v])=>v===(k.startsWith('/')?404:403)));
    await sleep(130);
    fault=false;
    await unchanged(restricted);
    calls.push({actor:'direct browser probes',status:denials});
    await openDiff();
    await button('Watch Paris').click();
    await button('Save watch').click();
    await button('Confirm watch').click();
    await text('Watch saved for Paris');
    assert.equal((await get('history',{id:'Q90'})).item.watch.expires,null);
    await step('37-private-only','Save a watch under the restricted policy.','A private change is allowed. Public history remains unchanged.');
    verify('Agent cannot read hidden state, post Infra events or invoke forbidden writes. Restricted watch succeeds');
    await Promise.all([...pending]);
    verify('No unexpected browser, network or console errors',errors.length===0);
    return {run,viewport,browser:browser.version(),browserName,account:seedData.data.account_id,checks,actions,calls,errors,expectedNetwork:network};
  } catch (error) {
    console.error('Failed after '+stage+' on '+run,errors,network);
    const visible = await page.locator('body').innerText().catch(()=>null);
    if (visible) console.error('Visible text',visible.slice(0,1100));
    if (shots && visible) await page.screenshot({path:path.join(shots,'failure.png')}).catch(()=>{});
    throw error;
  } finally { await context.close(); await h.close(); }
}

(async()=>{
  const browser=await pw[browserName].launch();
  try {
    const runs=[];
    if (!process.argv.includes('--full')) runs.push(await flow(browser,false));
    if (!process.argv.includes('--smoke')) runs.push(await flow(browser,true));
    console.log(JSON.stringify({node:process.version,runs},null,2));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
