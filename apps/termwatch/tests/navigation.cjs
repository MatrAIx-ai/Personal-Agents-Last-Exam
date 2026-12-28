'use strict';
// Replay the implementation review on a fresh evaluation seed at each width.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const pw=require('playwright');
const {launch,seed}=require('../scripts/host.cjs');
const engine=process.env.BROWSER||'chromium';
const shots=process.env.SHOTS;

async function replay(browser,viewport) {
  const h=await launch('termwatch-navigation-'+viewport.width);
  const page=await browser.newPage({viewport,locale:'en-US',timezoneId:'Asia/Kolkata'});
  page.setDefaultTimeout(10000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const link=name=>page.getByRole('link',{name,exact:true});
  const y=()=>page.evaluate(()=>window.scrollY);
  const busyDone=()=>page.locator('#page[aria-busy=false]').waitFor();
  async function view(title) {
    await page.locator('h1').filter({hasText:title}).waitFor();
    await busyDone();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow in '+title);
  }
  async function capture(label) {
    if (shots) await page.screenshot({path:path.join(shots,viewport.width+'-'+label+'.jpg'),quality:81,caret:'initial'});
  }
  const errors=[],dropped=[];
  const log={viewport};
  try {
    const payload=seed();
    assert.equal((await h.load(payload)).status,'ready');
    const web=await h.web();
    const open=async (route,title)=>{await page.goto(web.url+'/#/'+route);await view(title);};
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if (!r.url().startsWith(web.url+'/')) errors.push('external request');});
    page.on('response',r=>{if (r.status()>=400) errors.push('HTTP '+r.status());});
    page.on('requestfailed',r=>dropped.push(new URL(r.url()).pathname));
    // Deliberate route aborts can also emit a console error.
    page.on('console',e=>{
      if (e.type()==='error' && !/Failed to load resource|Load failed|NS_BINDING_ABORTED|net::ERR_FAILED/i.test(e.text())) errors.push(e.text());
    });
    const disconnect=url=>page.route('**/'+url,r=>r.abort('failed'),{times:1});
    async function retry(title) {
      const message=await page.locator('.problem .bad').innerText();
      assert.match(message,/Could not reach the local app/);
      assert.doesNotMatch(message,/fetch|Load failed/i);
      await button('Try again').click();
      await view(title);
    }

    // Start with a failed handshake. A second attempt needs the access link,
    // but that link must already be out of the address bar.
    await page.addInitScript(()=>Object.defineProperty(Intl,'DisplayNames',{value:undefined}));
    await disconnect('session');
    await page.goto(web.accessUrl);
    await view('Unable to connect');
    assert.ok(!page.url().includes('access='));
    await retry('Recent changes');

    const languages=await page.locator('[name=language] option').evaluateAll(options=>
      Object.fromEntries(options.filter(o=>o.value).map(o=>[o.value,o.textContent])));
    log.namedLanguages=Object.keys(languages).length;
    assert.equal(log.namedLanguages,122);
    for (const [code,text] of Object.entries(languages)) {
      assert.ok(text.endsWith(' ('+code+')') && text.length>code.length+3,code);
    }
    for (const [code,name] of Object.entries({arz:'Egyptian Arabic',ary:'Moroccan Arabic',lad:'Ladino',
      mul:'default for all languages',nv:'Navajo',wls:'Wallisian'})) assert.equal(languages[code],name+' ('+code+')');

    await page.getByLabel('Rows per page').selectOption('50');
    await page.getByText('1–50 of 360',{exact:true}).waitFor();
    await page.evaluate(()=>scrollTo(0,1500));
    const rows=page.locator('.revision');
    const index=await rows.evaluateAll(rs=>rs.findIndex(r=>r.getBoundingClientRect().top>120));
    assert.ok(index>0);
    const change=rows.nth(index).getByText('diff',{exact:true});
    const href=await change.getAttribute('href');
    await change.click();
    await view('Difference between revisions');
    assert.equal(await y(),0);
    await page.goBack();
    await view('Recent changes');
    assert.equal(await change.getAttribute('href'),href);
    assert.equal(await y(),1500);
    await page.goForward();
    await view('Difference between revisions');
    await page.goBack();
    await view('Recent changes');
    log.restoredY=await y();
    assert.equal(log.restoredY,1500);
    await capture('back');

    async function saveWatch(edit) {
      const star=button(edit?'Edit watch Venice':'Watch Venice');
      await star.scrollIntoViewIfNeeded();
      if (edit) await star.evaluate(el=>scrollBy(0,el.getBoundingClientRect().top-24));
      const before=await y();
      assert.ok(before>0);
      await star.click();
      if (edit) await page.locator('dialog select').selectOption('week');
      await button('Save watch').click();
      await button('Confirm watch').click();
      const notice=page.locator('#feedback .message');
      await notice.waitFor();
      await busyDone();
      assert.equal(await y(),before);
      assert.match(await notice.innerText(),/Watch saved for Venice/);
      const a=await notice.boundingBox();
      const b=await button('Edit watch Venice').boundingBox();
      assert.ok(a.y>=0 && a.y+a.height<=viewport.height);
      assert.ok(b.y>=0 && b.y+b.height<=viewport.height);
      assert.ok(a.y+a.height<=b.y || b.y+b.height<=a.y || a.x+a.width<=b.x || b.x+b.width<=a.x);
      const {item}=await h.agent.call('termwatch.history',{id:'Q641',limit:1});
      if (edit) assert.equal(Date.parse(item.watch.expires),Date.parse(payload.virtual_now)+604800000);
      else assert.equal(item.watch.expires,null);
      await capture(edit?'watchlist':'places');
      await button('Dismiss message').click();
      assert.equal(await y(),before);
      return {before,after:await y(),expires:item.watch.expires};
    }
    await open('items','Places');
    assert.equal(await y(),0);
    log.places=await saveWatch(false);
    await open('watchlist','Watchlist');
    log.watchlist=await saveWatch(true);

    const beforeDraft=await h.snapshot();
    const undo='undo?id=2567952526';
    const reason=page.locator('input[name=reason]');
    const draft='Keep the spelling in the original source';
    await open(undo,'Undo change');
    await reason.fill(draft);
    for (const [target,title] of [[link('Original change'),'Difference between revisions'],
      [page.locator('header nav a[href="#/watchlist"]'),'Watchlist']]) {
      await target.click();
      await view(title);
      await page.goBack();
      await view('Undo change');
      assert.equal(await reason.inputValue(),draft);
      assert.ok(!decodeURIComponent(page.url()).includes(draft));
      assert.ok(!await page.evaluate(value=>JSON.stringify(history.state).includes(value),draft));
    }
    await reason.scrollIntoViewIfNeeded();
    await capture('draft');
    await open('undo?id=2547042593','Undo change');
    assert.equal(await reason.inputValue(),'');
    await page.goBack();
    await view('Undo change');
    assert.equal(await reason.inputValue(),draft);
    await link('Cancel').click();
    await view('Difference between revisions');
    await page.goBack();
    await view('Undo change');
    assert.equal(await reason.inputValue(),'');
    await reason.fill(draft);
    const afterDraft=await h.snapshot();
    assert.deepEqual(afterDraft.data,beforeDraft.data);
    assert.equal(afterDraft.revision,beforeDraft.revision);
    const {epoch,revision}=beforeDraft;
    await link('Original change').click();
    await view('Difference between revisions');
    assert.equal((await h.infra.call('env.reset',{profile:'sandbox',expected_version:{epoch,revision}})).status,'ready');
    await page.goBack();
    await view('Undo change');
    assert.equal(await reason.inputValue(),'');
    log.draft='Retained via Original change and Watchlist, isolated by revision, cleared on Cancel and reset';

    await open('changes','Recent changes');
    await page.locator('[name=language]').selectOption('nv');
    await button('Apply filters').click();
    await page.getByText('1–3 of 3',{exact:true}).waitFor();
    assert.equal(await page.locator('.revision .summary').filter({hasText:'Navajo (nv)'}).count(),3);
    assert.equal(await rows.count(),3);
    await rows.first().scrollIntoViewIfNeeded();
    await capture('language');
    await open('history?id=Q3624&view=terms','Revision history');
    await page.locator('td').getByText('Navajo (nv)',{exact:true}).waitFor();

    await open('changes','Recent changes');
    await page.locator('[name=item]').selectOption('Q90');
    await page.locator('.dates summary').click();
    const from=page.locator('[name=from]'),until=page.locator('[name=until]');
    const problem=page.locator('#date-error');
    await from.evaluate(n=>{n.value='12025-01-01';n.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await from.inputValue(),'12025-01-01');
    await button('Apply filters').click();
    await problem.waitFor();
    assert.match(await problem.innerText(),/four-digit year/);
    assert.ok(await problem.evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight+1));
    assert.equal(await from.getAttribute('aria-invalid'),'true');
    assert.equal(await page.locator('input[type=date]').count(),2);
    assert.equal(await page.locator('[name=item]').inputValue(),'Q90');
    await capture('date');
    await from.fill('2026-11-11');
    await until.fill('2026-11-10');
    await button('Apply filters').click();
    assert.match(await problem.innerText(),/same as or later/);
    await until.fill('2026-11-11');
    await button('Apply filters').click();
    await page.getByText('1–1 of 1',{exact:true}).waitFor();
    await page.locator('.revision a[href="#/diff?id=2567952526"]').first().waitFor();
    assert.equal(await rows.count(),1);
    assert.equal(await problem.textContent(),'');
    for (const invalid of ['from=2026-02-29','until=9999-12-31']) {
      await open('changes?'+invalid,'Recent changes');
      assert.match(await problem.innerText(),/Date filters were not applied/);
    }
    log.dates='Rejected year 12025, reversed range, invalid leap day and overflowing endpoint. Same-day UTC filter returned one Paris edit';

    await disconnect('api/call');
    await open('items','Unable to open');
    await capture('offline');
    await retry('Places');
    assert.deepEqual(dropped,['/session','/api/call']);
    assert.deepEqual(errors,[]);
    return {...log,recovered:dropped,errors};
  } finally {
    await page.close();
    await h.close();
  }
}

(async()=>{
  if (shots && engine==='webkit') throw Error('Use Chromium for screenshots. WebKit injects a blocked inline style.');
  if (shots) fs.mkdirSync(shots,{recursive:true});
  const browser=engine==='chrome'?await pw.chromium.launch({channel:'chrome'}):await pw[engine].launch();
  try {
    const results=[];
    for (const width of [1280,390]) results.push(await replay(browser,{width,height:width===390?844:900}));
    console.log(JSON.stringify({engine,version:browser.version(),node:process.version,results},null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(String(e.stack).replace(/#access=\S+/g,'[redacted]'));process.exitCode=1;});
