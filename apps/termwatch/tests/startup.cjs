'use strict';
// Exercise the public demo entry point without recording any access link.
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(browser, smoke, restricted) {
  const args = [path.resolve(__dirname,'../scripts/demo.cjs')];
  if (smoke) args.push('--smoke');
  if (restricted) args.push('--restricted');
  const child = spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});
  let stderr = '';
  child.stderr.on('data',d=>{stderr+=d;});
  const exit = once(child,'exit');
  const page = await browser.newPage();
  const errors = [];
  page.setDefaultTimeout(7000);
  page.on('console',m=>{if(m.type()==='error') errors.push('console error');});
  page.on('pageerror',()=>errors.push('page error'));
  page.on('response',r=>{if (r.status()>=400) errors.push(r.status());});
  page.on('requestfailed',()=>errors.push('request error'));
  const url = new Promise((resolve,reject)=>{
    const timer = setTimeout(()=>reject(Error('No local access link')),10000);
    let buf = '';
    child.stdout.on('data',s=>{
      buf += s;
      const match = buf.match(/^Open (http:\/\/127\.0\.0\.1:\d+\/#access=[a-f0-9]+)\n/);
      if (match) {clearTimeout(timer);resolve(match[1]);}
    });
    child.once('exit',()=>{clearTimeout(timer);reject(Error('Demo exited during startup'));});
  });
  try {
    await page.goto(await url);
    const text=t=>page.getByText(t,{exact:false}).first().waitFor();
    const link=name=>page.getByRole('link',{name,exact:true});
    await text(smoke?'1–5 of 5':'1–25 of 360');
    assert.ok(!page.url().includes('access='));
    await text(restricted?'You can watch.':'You can patrol, undo, watch.');
    const origin = new URL(page.url()).origin;
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'workspace');
    await link('Places').click();
    await link('Paris').click();
    await text('Revision history');
    await page.locator('.tabs').getByText('Recent changes',{exact:true}).click();
    await text(smoke?'1–1 of 1':'1–15 of 15');
    await page.locator('.revision').first().locator('a').last().click();
    await text('Difference between revisions');
    await page.locator('.tabs').getByText('Current terms').click();
    await text('Current tracked terms');
    await page.locator('.tabs').getByText('View history').click();
    await text('Filter revisions');
    if (!restricted) {
      const id = smoke?'demo1':'2567952526';
      await page.goto(origin+'/#/undo?id='+id);
      await text('Review the inverse');
      await page.reload();
      await text('Review the inverse');
      await link('View history').click();
      await text('Revision history');
      await page.goBack();
      await link('Original change').click();
      await text('Difference between revisions');
      await page.goto(origin+'/#/undo?id=missing');
      await text('Revision not found');
      await link('Review original change').click();
      await page.waitForURL('**/#/diff?id=missing');
      await text('Revision not found');
    }
    await page.goto(origin+'/#/diff?id=missing');
    await text('Revision not found');
    const refresh=page.waitForResponse(r=>r.url()===origin+'/api/call' && r.request().postDataJSON().name==='termwatch.diff');
    await page.getByRole('button',{name:'Try again'}).click();
    assert.equal((await (await refresh).json()).status,'not_found');
    await page.locator('#page[aria-busy=false]').waitFor();
    await text('Revision not found');
    await page.locator('main').getByText('Recent changes',{exact:true}).click();
    await text('Review changes to multilingual');
    await page.locator('.dates summary').click();
    await page.locator('[name=from]').fill('2026-10-10');
    await page.locator('[name=until]').fill('2026-10-09');
    await page.getByRole('button',{name:'Apply filters'}).click();
    await text('The last day must be the same as or later');
    assert.equal(await page.locator('[name=from]').inputValue(),'2026-10-10');
    await page.locator('[name=until]').fill('2026-10-10');
    await page.getByRole('button',{name:'Apply filters'}).click();
    await page.waitForURL('**/*from=2026-10-10*until=2026-10-10*');
    await page.locator('#page[aria-busy=false]').waitFor();
    assert.equal(await page.locator('.filter-feedback').innerText(),'');
    await link('Places').click();
    await page.getByTitle('Show recent changes').first().click();
    await text('Review changes to multilingual');
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
    child.kill('SIGINT');
    const [code] = await exit;
    assert.equal(code,0);
    assert.equal(stderr.length,0);
  }
  return {seed:smoke?'minimal':'evaluation',profile:restricted?'scenario':'sandbox',controls:'passed',exit:0,errors};
}

(async()=>{
  const browser=await chromium.launch();
  try {
    const runs=[];
    for (const smoke of [false,true]) for (const restricted of [false,true]) {
      runs.push(await check(browser,smoke,restricted));
    }
    console.log(JSON.stringify({node:process.version,chromium:browser.version(),runs},null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(String(e.stack).replace(/#access=\S+/g,'#access=[removed]'));process.exitCode=1;});
