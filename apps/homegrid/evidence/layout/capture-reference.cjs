'use strict';
// Saves each reference page from a live, signed-out browser session: an MHTML (CDP Page.captureSnapshot, kept
// outside the repository) and a picture of the first 2400 px (committed under shots-ref/). Optional cookies are
// declined first so the consent banner does not cover the page. Usage, from the repository root:
//   node apps/homegrid/evidence/layout/capture-reference.cjs MHTML_DIR NAME=URL ...
// Then measure the MHTML files with layout_facts.py and run attach-shots.cjs (see README.md).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require(require.resolve('playwright', {paths: [process.cwd()]}));
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const [dir, ...pages] = process.argv.slice(2);
const shots = path.join(__dirname, 'shots-ref');
(async () => {
  fs.mkdirSync(dir, {recursive: true}); fs.mkdirSync(shots, {recursive: true});
  const browser = await chromium.launch({headless: true}), log = [];
  for (const arg of pages) {
    const [name, url] = arg.split(/=(.*)/s);
    const context = await browser.newContext({userAgent: UA, viewport: {width: 1280, height: 900}, deviceScaleFactor: 1});
    const page = await context.newPage();
    const response = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 90000});
    try { await page.waitForLoadState('networkidle', {timeout: 25000}); } catch { /* pages that keep polling */ }
    await page.waitForTimeout(4000);
    const reject = page.getByRole('button', {name: 'Reject All'});
    if (await reject.count()) { try { await reject.first().click({timeout: 3000}); } catch { /* banner already gone */ } }
    await page.waitForTimeout(1500);
    const {data} = await (await context.newCDPSession(page)).send('Page.captureSnapshot', {format: 'mhtml'});
    fs.writeFileSync(path.join(dir, name + '.mhtml'), data);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const shot = `${name}-live.jpg`;
    await page.screenshot({path: path.join(shots, shot), type: 'jpeg', quality: 70, fullPage: true, clip: {x: 0, y: 0, width: 1280, height: Math.min(2400, height)}});
    log.push({name, url, final_url: page.url(), status: response && response.status(), title: await page.title(), captured_at: new Date().toISOString(),
      mhtml_sha256: crypto.createHash('sha256').update(data).digest('hex'), shot: 'shots-ref/' + shot});
    console.log(name, page.url(), JSON.stringify(await page.title()));
    await context.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'reference-captures.json'), JSON.stringify({viewport: '1280x900', user_agent: UA, signed_in: false, cookies: 'optional cookies declined (Reject All)', captures: log}, null, 2) + '\n');
})().catch(e => { console.error(e); process.exit(1); });
