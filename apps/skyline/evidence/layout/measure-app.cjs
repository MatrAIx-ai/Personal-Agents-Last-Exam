'use strict';
// The App side of the layout comparison. It prepares this App's dataset demo run (examples/gui-demo.cjs),
// serves it on the unmodified Web Host and evaluates the FACTS function of
// skills/env/skills/gui-layout-compare/scripts/layout_facts.py, read from that file unchanged, on each page,
// through the repository's pinned Playwright. Output has the shape layout_facts.py writes: candidate.json
// and one picture per page in shots-app/.
//   node apps/<app>/evidence/layout/measure-app.cjs <width> <height> name=/route ...
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const out = __dirname, appDir = path.join(__dirname, '../..'), root = path.join(appDir, '../..'), app = path.basename(appDir);
const [W, H, ...pairs] = process.argv.slice(2);
const {chromium} = require(path.join(root, 'node_modules/playwright'));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {prepare, registry} = require(path.join(appDir, 'examples/gui-demo.cjs'));
const FACTS = fs.readFileSync(path.join(root, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'), 'utf8').split('FACTS = r"""')[1].split('"""')[0];
const shotName = n => n.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) + '-' + crypto.createHash('sha256').update(n).digest('hex') + '.jpg';
const SETTLE_MS = 1500;

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), app + '-layout-'));
  await prepare({run:'layout', stateDir});
  const host = await start({app, registry, run:'layout', stateDir, profile:'sandbox'});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const context = await browser.newContext({viewport:{width:Number(W), height:Number(H)}, deviceScaleFactor:1, locale:'en-US'});
  const page = await context.newPage(), got = {};
  await page.goto(host.accessUrl); await page.locator('main h1').waitFor({state:'attached'});
  fs.rmSync(path.join(out, 'shots-app'), {recursive:true, force:true}); fs.mkdirSync(path.join(out, 'shots-app'));
  for (const pair of pairs) {
    const i = pair.indexOf('='), name = pair.slice(0, i), route = pair.slice(i + 1);
    await page.goto(host.url + route); await page.locator('main h1').waitFor({state:'attached'});
    await page.waitForFunction(() => document.getElementById('app').dataset.drawn === location.pathname + location.search);
    await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0));
    await page.evaluate('document.fonts.ready'); await page.waitForTimeout(SETTLE_MS);
    const facts = await page.evaluate('(' + FACTS + ')()'), shot = path.join('shots-app', shotName(name));
    await page.screenshot({path:path.join(out, shot), fullPage:true, type:'jpeg', quality:70, clip:{x:0, y:0, width:facts.viewport, height:Math.min(2400, facts.scroll_h)}});
    facts.shot = shot; facts.url = 'http://127.0.0.1:<port>' + route; got[name] = facts;
    console.log(name + ' | ' + await page.title());
  }
  fs.writeFileSync(path.join(out, 'candidate.json'), JSON.stringify(got, null, 1) + '\n');
  await browser.close(); await host.close(); fs.rmSync(stateDir, {recursive:true, force:true});
})().catch(e => { console.error(e); process.exitCode = 1; });
