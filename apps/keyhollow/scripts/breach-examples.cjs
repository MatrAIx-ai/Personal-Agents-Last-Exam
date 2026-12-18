#!/usr/bin/env node
'use strict';
// The side-by-side pictures the real-data check asks for: each drawn breach's saved page, with the site's
// name, logo, title and description masked, beside the record as the seed stores it.
//   node scripts/breach-examples.cjs --raw <folder> <record id> ...
// The saved pages stay in the author's raw folder; only the masked pictures are written, to
// evidence/data/examples/<record id>.png. Needs Playwright and Google Chrome, as the browser tests do.
const fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const ROOT = path.join(__dirname, '..');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const raw = arg('--raw') && path.resolve(arg('--raw')), ids = process.argv.slice(2).filter((x, i, all) => x !== '--raw' && all[i - 1] !== '--raw');
if (!raw || !ids.length) { console.error('Usage: node scripts/breach-examples.cjs --raw <folder> <record id> ...'); process.exit(2); }

const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/evaluation/index.json')));
const names = JSON.parse(fs.readFileSync(path.join(raw, 'candidate-names.json')));
const list = JSON.parse(fs.readFileSync(path.join(raw, 'hibp-list/breaches.json')));
// Chrome names a saved page after its title, so each page is found by the address in its MHTML header.
const pages = new Map();
for (const f of fs.readdirSync(path.join(raw, 'hibp-pages')).filter(f => f.endsWith('.mhtml'))) {
  const m = fs.readFileSync(path.join(raw, 'hibp-pages', f)).subarray(0, 4096).toString('latin1')
    .match(/^Snapshot-Content-Location:\s*https:\/\/haveibeenpwned\.com\/Breach\/([^\s?#]+)/mi);
  if (m) pages.set(m[1], path.join(raw, 'hibp-pages', f));
}

const escape = s => s.replace(/[&<>]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[c]);

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  const out = path.join(ROOT, 'evidence/data/examples');
  fs.mkdirSync(out, {recursive:true});
  let failed = false;
  for (const id of ids) {
    const dataset = index.datasets.find(d => d.real_breaches[id]);
    if (!dataset) { console.error(id + ': not a real breach record'); failed = true; continue; }
    const name = names[dataset.real_breaches[id]], source = list.find(b => b.Name === name), file = pages.get(name);
    if (!file) { console.error(id + ': the saved page is missing'); failed = true; continue; }
    const record = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/evaluation', dataset.name, 'seed.json'))).breaches.find(b => b.id === id);
    // Every word that names the business, as the list publishes it.
    const terms = [...new Set([source.Name, source.Title, source.Domain].filter(t => t && t.length >= 3))];

    const page = await browser.newPage({viewport:{width:1440, height:900}});
    await page.goto(pathToFileURL(file).href);
    await page.waitForTimeout(1000);
    const leftover = await page.evaluate(terms => {
      const box = el => { el.style.background = '#1d2730'; el.style.color = '#1d2730'; el.style.borderRadius = '4px';
        for (const c of el.querySelectorAll('*')) { c.style.color = '#1d2730'; c.style.background = 'transparent'; } };
      document.querySelectorAll('.breach-logo').forEach(box);
      document.querySelectorAll('.breach-logo img').forEach(img => img.remove());
      document.querySelectorAll('main h1, .breach-details .col-lg-8 > .card:first-child p').forEach(box);
      const pattern = new RegExp(terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
      const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) n.textContent = n.textContent.replace(pattern, m => '█'.repeat(Math.min(m.length, 12)));
      for (const a of document.querySelectorAll('main a')) a.removeAttribute('href');
      // What is still readable must not name the business.
      const visible = [...document.querySelectorAll('main *')].filter(e => e.style.color !== 'rgb(29, 39, 48)').map(e => e.textContent).join(' ');
      return terms.filter(t => visible.toLowerCase().includes(t.toLowerCase()));
    }, terms);
    if (leftover.length) { console.error(id + ': a name is still readable on the masked page'); failed = true; await page.close(); continue; }
    const shot = await page.locator('main').screenshot({type:'png'});
    await page.close();

    const sheet = await browser.newPage({viewport:{width:1720, height:900}});
    await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:24px;font:14px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1d2730;background:#f2f4f6}
      .grid{display:grid;grid-template-columns:1040px 1fr;gap:24px;align-items:start}
      h2{font-size:15px;margin:0 0 8px}p{margin:0 0 12px;color:#62707c}
      img{width:1040px;border:1px solid #dde2e7;border-radius:8px;background:#fff}
      pre{margin:0;padding:16px;background:#fff;border:1px solid #dde2e7;border-radius:8px;white-space:pre-wrap;word-break:break-word;font:13px/1.5 ui-monospace,Menlo,monospace}
    </style><div class="grid"><div><h2>The page as saved on ${fs.statSync(file).mtime.toISOString().slice(0, 10)}</h2>
      <p>Have I Been Pwned's public breach page. The site's name, logo, title and description are masked.</p>
      <img src="data:image/png;base64,${shot.toString('base64')}"></div>
      <div><h2>The record ${escape(id)}, as data/evaluation/${escape(dataset.name)}/seed.json stores it</h2>
      <p>The site is renamed onto .example; the breach date, the time it was added (as the report time in New York) and the data types are kept.</p>
      <pre>${escape(JSON.stringify(record, null, 2))}</pre></div></div>`);
    await sheet.screenshot({path:path.join(out, id + '.png'), fullPage:true});
    await sheet.close();
    console.log(id + ': written to evidence/data/examples/' + id + '.png');
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
