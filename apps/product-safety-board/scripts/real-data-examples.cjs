#!/usr/bin/env node
'use strict';
// Side-by-side pictures for the records the env-real-data check draws (rule 12), from the repository root:
//   node apps/product-safety-board/scripts/real-data-examples.cjs 26-209 26-319 27-064
// Left: the reference, which is the raw record exactly as the CPSC Recall Retrieval Web Service returned it
// (dataset/raw/, kept verbatim; the cpsc.gov recall pages refused automated requests, so no page capture exists).
// Right: the same recall as this App shows it on the hh-01 seed at 2026-12-28 09:00 Eastern. Nothing is drawn:
// both sides are screenshots. A recall record holds no personal data, so nothing needed redacting.
// Needs Playwright with Chromium, or a local Chrome (PALE_CHROME), like tests/browser.test.cjs.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const { chromium } = require(require.resolve('playwright', { paths: [root] }));
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const OUT = path.join(pkg, 'evidence/data/examples');

async function launch() {
  try { return await chromium.launch({ headless: true }); }
  catch (e) {
    const exe = process.env.PALE_CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
    if (!exe) throw e;
    return chromium.launch({ headless: true, executablePath: exe });
  }
}
function rawRecord(number) {
  const digits = number.replace('-', '');
  for (const f of fs.readdirSync(path.join(pkg, 'dataset/raw')).sort()) {
    const file = JSON.parse(fs.readFileSync(path.join(pkg, 'dataset/raw', f), 'utf8'));
    const hit = file.recalls.find(r => r.RecallNumber === digits);
    if (hit) return { file: 'dataset/raw/' + f, record: hit };
  }
  throw Error('No raw record for ' + number);
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

async function main() {
  const ids = process.argv.slice(2);
  if (!ids.length) { console.error('usage: real-data-examples.cjs <recall number> ...'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-examples-'));
  const host = await start({ app: 'product-safety-board', registry: path.join(pkg, 'registry.json'), stateDir, run: 'real-data-examples' });
  const browser = await launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 1500 } })).newPage();
    await page.goto(host.accessUrl); await page.locator('#app[aria-busy=false]').waitFor();
    for (const number of ids) {
      const { file, record } = rawRecord(number);
      await page.goto(host.url + '/#/recalls/psb-rcl-' + number.replace('-', ''));
      await page.waitForSelector('article.recall'); await page.locator('#app[aria-busy=false]').waitFor();
      const app = (await page.locator('main').screenshot()).toString('base64');
      const keep = ['RecallNumber', 'RecallDate', 'Title', 'Products', 'Hazards', 'Remedies', 'RemedyOptions', 'Manufacturers', 'Retailers', 'ProductUPCs', 'Images'];
      const shown = Object.fromEntries(keep.map(k => [k, record[k]]));
      const composed = `<!doctype html><meta charset="utf-8"><style>
        body{margin:0;font:13px/1.35 Arial,sans-serif;display:grid;grid-template-columns:560px 1100px;gap:16px;padding:16px;background:#eef1f4}
        h2{font-size:15px;margin:0 0 8px} pre{white-space:pre-wrap;word-break:break-word;background:#fff;border:1px solid #ccd;padding:10px;margin:0;font-size:11.5px}
        img{width:1100px;border:1px solid #ccd;background:#fff}</style>
        <section><h2>Reference: raw API record ${esc(number)} (${esc(file)}, as served)</h2><pre>${esc(JSON.stringify(shown, null, 1))}</pre></section>
        <section><h2>This App: recall page on the hh-01 seed, 2026-12-28 09:00 Eastern</h2><img src="data:image/png;base64,${app}"></section>`;
      const sheet = await browser.newPage({ viewport: { width: 1700, height: 900 } });
      await sheet.setContent(composed);
      await sheet.screenshot({ path: path.join(OUT, number + '.png'), fullPage: true });
      await sheet.close();
      console.log('wrote evidence/data/examples/' + number + '.png');
    }
  } finally { await browser.close(); await host.close(); fs.rmSync(stateDir, { recursive: true, force: true }); }
}
main().catch(e => { console.error(e); process.exit(1); });
