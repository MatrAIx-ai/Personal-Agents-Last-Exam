'use strict';
// Check rendered words and a stationary pointer, rather than just the DOM text
// or two separate locator clicks (which would follow a moving target).
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const pw=require('playwright');
const {launch,seed}=require('../scripts/host.cjs');
const engine=process.env.BROWSER||'chromium';
const shots=process.env.SHOTS;

// A single word may have several fragments on a line, e.g. bidirectional text.
// Detect actual line changes within Latin words in both the UI and linked terms.
function inspectTable(table) {
  const walker=document.createTreeWalker(table,NodeFilter.SHOW_TEXT);
  const range=document.createRange();
  const split=[];
  let words=0;
  for (let n=walker.nextNode();n;n=walker.nextNode()) {
    for (const match of n.data.matchAll(/\p{Script=Latin}{2,}/gu)) {
      words++;
      range.setStart(n,match.index);
      range.setEnd(n,match.index+match[0].length);
      const rects=Array.from(range.getClientRects()).filter(r=>r.width>0);
      if (rects.some(r=>r.top>=rects[0].bottom)) split.push(match[0]);
    }
  }
  const box=table.parentElement;
  const extra=box.scrollWidth-box.clientWidth;
  box.scrollLeft=extra;
  const reachable=table.getBoundingClientRect().right<=box.getBoundingClientRect().right+1;
  box.scrollLeft=0;
  return {words,split,extra,reachable};
}

async function run(browser,h) {
  const payload=seed();
  assert.equal((await h.load(payload)).status,'ready');
  const web=await h.web();
  const page=await browser.newPage({locale:'en-US',timezoneId:'Asia/Kolkata'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if (e.type()==='error') errors.push(e.text());});
  page.on('request',r=>{if (!r.url().startsWith(web.url+'/')) errors.push('external request');});
  page.on('requestfailed',r=>errors.push(new URL(r.url()).pathname));
  page.on('response',r=>{if (r.status()>=400) errors.push('HTTP '+r.status());});
  const ready=()=>page.locator('#page[aria-busy=false]').waitFor();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
    'page overflow at '+page.viewportSize().width);
  const capture=async label=>{
    if (shots) await page.screenshot({path:path.join(shots,label+'.jpg'),quality:82,caret:'initial'});
  };
  await page.goto(web.accessUrl);
  await page.getByRole('heading',{name:'Recent changes'}).waitFor();
  const initial=await h.snapshot();
  const table=page.locator('.scroll table');
  const tables=[],turns=[];
  const cities=payload.data.items.map(item=>item.id);
  const examples=['Q90','Q84','Q3130','Q641'];
  for (const [width,height,large] of [[390,844,false],[768,900,false],[320,568,true]]) {
    await page.setViewportSize({width,height});
    const routes=(large?examples:cities).map(id=>'history?id='+id+'&view=terms');
    routes.push('diff?id=2567952526');
    const sample={width,large,views:routes.length,words:0,localScroll:0};
    for (const route of routes) {
      await page.goto(web.url+'/#/'+route);
      const diff=route.startsWith('diff');
      await page.getByRole('heading',{name:diff?/Current terms for/:/Revision history/}).waitFor();
      await ready();
      if (large && route===routes[0]) await page.getByLabel('Large',{exact:true}).check();
      const result=await table.evaluate(inspectTable);
      assert.ok(result.words>3 && result.reachable,route);
      assert.deepEqual(result.split,[],width+' px, '+route);
      sample.words+=result.words;
      if (result.extra>0) {
        sample.localScroll++;
        assert.equal(await table.evaluate(t=>t.parentElement.tabIndex),0);
      }
      await fits();
      if (shots && !large && (width===390 && (diff || route.startsWith('history?id=Q90&')) ||
          width===768 && route.startsWith('history?id=Q84&'))) {
        await page.locator('.scroll').evaluate(el=>el.scrollIntoView({block:'start'}));
        await capture(width+'-'+(diff?'diff':width===390?'paris':'london'));
      }
    }
    tables.push(sample);
  }
  assert.ok(tables.at(-1).localScroll>0);

  const pager=page.getByRole('navigation',{name:'Result pages'});
  const advance=pager.getByRole('link',{name:'Next →',exact:true});
  const back=pager.getByRole('link',{name:'← Previous',exact:true});
  const rows=page.locator('.revision a:first-child');
  const expectedIds=payload.data.revisions.map(r=>r.id).reverse();
  async function check(start) {
    const label=(start+1)+'–'+Math.min(start+25,360)+' of 360';
    await pager.getByText(label,{exact:true}).waitFor();
    await ready();
    const ids=await rows.evaluateAll(links=>links.map(a=>a.hash.split('id=')[1]));
    assert.deepEqual(ids,expectedIds.slice(start,start+25));
    await fits();
  }
  async function point(link) {
    await link.scrollIntoViewIfNeeded();
    const b=await link.boundingBox();
    return [Math.floor(b.x+b.width/2),Math.floor(b.y+b.height/2)];
  }
  async function twice(link,a,b,delay) {
    const [x,y]=await point(link);
    await page.mouse.click(x,y);
    // Reproduce the reviewer's interval. Do not move to the new link.
    const pause=page.waitForTimeout(delay);
    await check(a);
    assert.equal(await link.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]),true);
    await pause;
    await page.mouse.click(x,y);
    await check(b);
    return [x,y];
  }
  for (const [width,height] of [[320,568],[390,844],[1280,900]]) {
    await page.setViewportSize({width,height});
    if (width!==320) await page.locator('input[name=size][value=standard]').check();
    await page.goto(web.url+'/#/changes');
    await check(0);
    assert.equal(await back.getAttribute('aria-disabled'),'true');
    assert.equal(await back.getAttribute('href'),null);
    for (const delay of width===320?[150]:[150,300,750,3000]) {
      const nextXY=await twice(advance,25,50,delay);
      if (shots && delay===150 && width!==320) {
        await pager.evaluate(n=>n.scrollIntoView({block:'center'}));
        await capture(width+'-page3');
      }
      const previousXY=await twice(back,25,0,150);
      turns.push({width,height,delay,nextXY,previousXY});
    }
    await page.goto(web.url+'/#/changes?offset=325');
    await check(325);
    await advance.click();
    await check(350);
    assert.equal(await advance.getAttribute('aria-disabled'),'true');
    assert.equal(await advance.getAttribute('href'),null);
    await page.goBack();
    await check(325);
  }
  // Open filters above the shared pager must stay open while paging. Closing
  // them shifts even a correctly aligned pair of links on a short screen.
  await page.setViewportSize({width:320,height:568});
  const shared={'changes':360,'items':24,'history?id=Q90':15,'watchlist':61,'watchlist?mode=actions':23};
  for (const [route,total] of Object.entries(shared)) {
    await page.goto(web.url+'/#/'+route+(route.includes('?')?'&':'?')+'limit=10');
    const first=pager.getByText('1–10 of '+total,{exact:true});
    await first.waitFor();
    if (route.startsWith('history')) await page.locator('.disclosure > summary').click();
    if (route!=='items') await page.locator('.dates summary').click();
    const xy=await point(advance);
    await page.mouse.click(...xy);
    await pager.getByText(/^11–/).waitFor();
    assert.ok(await advance.evaluate((el,p)=>el.contains(document.elementFromPoint(...p)),xy),route);
    await back.press('Enter');
    await first.waitFor();
    if (route!=='items') assert.ok(await page.locator('.dates[open]').isVisible());
    await fits();
  }
  const final=await h.snapshot();
  assert.equal(final.revision,initial.revision);
  assert.deepEqual(final.data,initial.data);
  assert.deepEqual(errors,[]);
  return {engine,version:browser.version(),node:process.version,tables,turns,shared,errors};
}

(async()=>{
  if (shots && engine==='webkit') throw Error('Use Chromium for screenshots. WebKit injects a blocked inline style.');
  if (shots) fs.mkdirSync(shots,{recursive:true});
  const browser=engine==='chrome'?await pw.chromium.launch({channel:'chrome'}):await pw[engine].launch();
  const h=await launch('termwatch-paging');
  try {console.log(JSON.stringify(await run(browser,h),null,2));}
  finally {await browser.close();await h.close();}
})().catch(e=>{console.error(String(e.stack).replace(/#access=\S+/g,'[redacted]'));process.exitCode=1;});
