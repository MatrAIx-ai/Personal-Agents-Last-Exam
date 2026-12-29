// Load-time measurement for Kinodex in headless Chrome (installed, channel chrome), 1360x900, the evaluation dataset at its
// clock. For each page: a cold open (a full page load of its address, the session already open), then a reload, and a
// navigation to it from Titles; for the "Show more" lists, the click. "First content" is the moment the page has drawn
// its data: #app has finished a render (data-renders up, aria-busy false) and no loading panel is left. It counts every
// /api request sent before that moment, by tool. Also records favicon requests and console errors.
// Usage: node docs/validation/kinodex/load-time/measure-load.cjs <checkout> <port> <out.json>, with Playwright on NODE_PATH.
// before.json and after.json beside it: fresh archives of 23fba2d6 and 6846ed1e, measured one after the other.
const path = require('node:path'), fs = require('node:fs');
const [repo, port, outFile] = process.argv.slice(2);
const {chromium} = require('playwright');
const {startKinodex} = require(path.resolve(repo, 'apps/kinodex/examples/web.cjs'));
const SEED = require(path.resolve(repo, 'apps/kinodex/data/evaluation/seed.json'));
const REAL = [...require(path.resolve(repo, 'apps/kinodex/data/real/films.json')).films, ...require(path.resolve(repo, 'apps/kinodex/data/real/series.json')).series];
const role = r => { const x = REAL.find(y => y.role === r); return SEED.titles.find(t => t.name === x.name && (t.kind === 'series' || t.year === x.year)).title_id; };
const LH = role('lantern-hill'), HL = role('harbor-lights');
const PAGES = [['Titles (home)', '#/titles'], ['Title page', '#/title/' + LH], ['Series episodes', '#/title/' + HL + '/episodes/1'], ['Where to watch', '#/watch'],
  ['Watchlist', '#/watchlist'], ['Diary', '#/diary'], ['Reviews', '#/reviews'], ['Lists', '#/lists'], ['A list', '#/list/ls-01'], ['Alerts', '#/alerts'],
  ['Corrections', '#/corrections'], ['Notices', '#/notices'], ['Account', '#/account'], ['Person', '#/person/' + SEED.credits.find(c => c.title_id === LH && c.role === 'actor' && c.billing_order === 1).person_id]];
(async () => {
  const h = await startKinodex({run: 'measure-load-' + Date.now(), port: Number(port)});
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  const out = {when: new Date().toISOString(), browser: 'Google Chrome ' + browser.version(), pages: [], show_more: [], favicon: [], console_errors: []};
  try {
    const context = await browser.newContext({viewport: {width: 1360, height: 900}});
    const page = await context.newPage();
    let log = [];
    page.on('request', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) { let n = ''; try { n = r.postDataJSON()?.name || ''; } catch {} log.push({t: Date.now(), path: u.pathname, name: n || u.pathname, bg: !!r.headers()['x-kinodex-check']}); } if (/favicon/.test(u.pathname)) out.favicon.push({path: u.pathname}); });
    page.on('response', r => { const u = new URL(r.url()); if (/favicon/.test(u.pathname)) out.favicon.push({path: u.pathname, status: r.status()}); });
    page.on('console', m => { if (m.type() === 'error') out.console_errors.push(m.text().slice(0, 160)); });
    const drawn = n => page.waitForFunction(n => { const a = document.querySelector('#app'); return Number(a?.dataset.renders || 0) > n && a.getAttribute('aria-busy') === 'false' && !document.querySelector('#page [data-loading]'); }, n, {timeout: 30000});
    const renders = () => page.evaluate(() => Number(document.querySelector('#app')?.dataset.renders || 0));
    const measure = async (label, kind, go) => {
      log = []; const before = kind === 'cold' || kind === 'reload' ? 0 : await renders(); const t0 = Date.now();
      await go(); await drawn(before).catch(async e => { console.log("TIMEOUT", label, kind, JSON.stringify(await page.evaluate(() => ({url: location.href, renders: document.querySelector("#app")?.dataset.renders, busy: document.querySelector("#app")?.getAttribute("aria-busy"), loading: !!document.querySelector("#page [data-loading]"), status: document.querySelector("#status")?.textContent, view: document.querySelector("#app")?.dataset.view})))); throw e; });
      const t1 = Date.now(), calls = log.filter(x => x.t <= t1 && !x.bg), byTool = {};
      for (const c of calls) byTool[c.name] = (byTool[c.name] || 0) + 1;
      return {label, kind, seconds: +((t1 - t0) / 1000).toFixed(2), api_calls: calls.length, by_tool: byTool};
    };
    // The session: the access link once (Titles), as a person opens Kinodex.
    out.pages.push(await measure('Titles (home), first open with the link', 'cold', () => page.goto(h.accessUrl)));
    const origin = new URL(h.accessUrl).origin;
    for (const [label, hash] of PAGES) {
      await page.goto('about:blank'); out.pages.push(await measure(label, 'cold', () => page.goto(origin + '/' + hash)));
      out.pages.push(await measure(label, 'reload', () => page.reload()));
      await page.goto(origin + '/#/titles'); await drawn(0);
      if (hash !== '#/titles') out.pages.push(await measure(label, 'navigation from Titles', () => page.evaluate(x => { location.hash = x; }, hash)));
    }
    for (const [label, hash, sel] of [['Where to watch: Show 50 more', '#/watch', '[data-action=show-more]'], ['Reviews: Show 50 more', '#/reviews/all', '[data-action=show-more]']]) {
      await page.goto(origin + '/' + hash); await drawn(0);
      if (label.startsWith('Where')) for (const chip of ['mine', 'watchlist']) if ((await page.getAttribute('.chip[data-filter=' + chip + ']', 'aria-pressed')) === 'true') { const n = await renders(); await page.click('.chip[data-filter=' + chip + ']'); await drawn(n); }
      out.show_more.push(await measure(label, 'click', () => page.click(sel)));
    }
  } finally { await browser.close(); await h.close(); }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n');
  for (const p of [...out.pages, ...out.show_more]) console.log((p.label + ' / ' + p.kind).padEnd(52), String(p.seconds).padStart(6) + ' s', String(p.api_calls).padStart(4) + ' calls', JSON.stringify(p.by_tool).slice(0, 110));
  console.log('favicon', JSON.stringify(out.favicon.slice(0, 6)), 'console errors', out.console_errors.length);
})().catch(e => { console.error(e); process.exit(1); });
