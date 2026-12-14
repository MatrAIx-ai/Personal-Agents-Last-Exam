'use strict';
// Kitewatch's page in installed Google Chrome (which reviewers use; the browser test runs Playwright's bundled Chromium):
// start the page with the README's command in a new run, open every route at 1360x900, and record the pictures per route
// (loaded / broken), failed requests, requests to anything but the loopback Host, and script and console errors; without
// --no-forbidden, also one forbidden Infra request through the Host. On Home it also opens every ⋮ menu on the first
// screen and that of a card scrolled to 8 px above the window's bottom edge: each whole menu must be inside the window,
// beside its ⋮. Needs Playwright 1.56.x and Google Chrome.
// Usage, from the repository root: node docs/validation/kitewatch/evidence/chrome-sweep.cjs . <port> <out.json> --chrome --no-forbidden
const {spawn} = require('child_process'), fs = require('fs'), {chromium} = require('playwright');
const [root, port, out] = process.argv.slice(2), CHROME = process.argv.includes('--chrome'), NO_FORBIDDEN = process.argv.includes('--no-forbidden');
const ROUTES = ['#/home', '#/search/skywatching', '#/channel/ch-fennel-ridge', '#/video/vid-c202766198', '#/video/vid-c202766198/25/transcript/meteors', '#/subscriptions', '#/notices',
  '#/history', '#/playlists', '#/playlist/pl-ines-watch-later', '#/playlist/pl-ines-joinery', '#/feedback', '#/supervision', '#/supervision/0/250', '#/credits', '#/nonsense'];
(async () => {
  const host = spawn('node', ['apps/kitewatch/examples/web.cjs', '--port', port], {cwd: root});
  let printed = '';
  const access = await new Promise((ok, no) => { host.stdout.on('data', d => { printed += d; const m = printed.match(/Open (\S+)/); if (m) ok(m[1]); }); host.on('exit', () => no(Error('host exited: ' + printed))); });
  const browser = await chromium.launch(CHROME ? {channel: 'chrome'} : {}), res = {browser: (CHROME ? 'Google Chrome ' : 'Chromium ') + browser.version(), command: 'node apps/kitewatch/examples/web.cjs --port ' + port, routes: [], failed: [], foreign: [], errors: []};
  try {
    const page = await (await browser.newContext({viewport: {width: 1360, height: 900}})).newPage();
    page.on('pageerror', e => res.errors.push(String(e))); page.on('console', m => m.type() === 'error' && res.errors.push(m.text()));
    page.on('response', r => { if (r.status() >= 400 && !/\/api\/call$/.test(new URL(r.url()).pathname)) res.failed.push(r.url().replace(/access=[^&#]+/, 'access=…') + ' HTTP ' + r.status()); });
    page.on('requestfailed', r => res.failed.push(r.url().replace(/access=[^&#]+/, 'access=…') + ' ' + (r.failure()?.errorText || '')));
    page.on('request', r => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol !== 'data:' && u.protocol !== 'blob:') res.foreign.push(r.url()); });
    const ready = () => page.waitForFunction(() => document.querySelector('#app')?.dataset.renders && document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('[data-loading]'));
    await page.goto(access); await ready();
    for (const h of ROUTES) {
      await page.evaluate(h => { location.hash = h; }, h); await page.waitForFunction(h => document.querySelector('#app').dataset.rendered === h, h); await ready();
      await page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 5000); }))); });
      res.routes.push(await page.evaluate(h => ({route: h, view: document.querySelector('#app').dataset.view, heading: document.querySelector('main h2')?.textContent.trim() || '',
        images: document.images.length, loaded: [...document.images].filter(i => i.complete && i.naturalWidth > 0).length,
        marked: [...document.querySelectorAll('.kw-nav [aria-current=page]')].map(a => (a.lastChild?.textContent || '').trim()).join(',') || 'none'}), h));
    }
    // the ⋮ menus at the bottom of Home's window stay inside it
    await page.evaluate(() => { location.hash = '#/home'; }); await page.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/home'); await ready();
    await page.evaluate(() => window.scrollTo(0, 0));
    const cards = await page.evaluate(() => [...document.querySelectorAll('[data-feed] [data-video]')].map(c => ({id: c.dataset.video, b: c.querySelector('[data-action=menu]')?.getBoundingClientRect().toJSON()})).filter(x => x.b));
    const first = cards.filter(x => x.b.top >= 0 && x.b.bottom <= 900).map(x => x.id), edge = cards[Math.min(16, cards.length - 1)].id;
    res.menus = [];
    for (const [id, scroll] of [...first.map(x => [x, false]), [edge, true]]) {
      const sel = '[data-feed] [data-video="' + id + '"] ';
      if (scroll) await page.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); window.scrollBy(0, b.bottom - (innerHeight - 8)); }, sel + '[data-action=menu]');
      await page.click(sel + '[data-action=menu]'); await page.locator(sel + '.popup:not([hidden])').waitFor();
      res.menus.push(await page.evaluate(s => { const p = document.querySelector(s + '.popup'), r = p.getBoundingClientRect(), b = document.querySelector(s + '[data-action=menu]').getBoundingClientRect();
        const up = p.classList.contains('up');
        return {case: '', menu_button_y: Math.round(b.top), room_below: Math.round(innerHeight - b.bottom), up, inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
                beside: up ? Math.abs(r.bottom - b.top) <= 12 : Math.abs(r.top - b.bottom) <= 12}; }, sel));
      res.menus[res.menus.length - 1].case = scroll ? 'a card 8 px above the bottom edge' : 'a card on the first screen';
      await page.evaluate(() => document.body.click());
    }
    if (!NO_FORBIDDEN) res.forbidden = await page.evaluate(async () => { const {csrf} = await (await fetch('/session')).json();
      const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})});
      return {http: x.status, body: await x.json()}; });
  } finally { await browser.close(); host.kill(); }
  res.passed = res.failed.filter(f => !/env\.snapshot/.test(f)).length === 0 && res.foreign.length === 0 && res.errors.filter(e => !/403|Forbidden|not permitted/.test(e)).length === 0
    && res.routes.every(r => r.images === r.loaded) && res.menus.every(m => m.inside && m.beside) && (NO_FORBIDDEN || res.forbidden.http >= 400);
  if (NO_FORBIDDEN) res.passed = res.passed && res.failed.length === 0 && res.errors.length === 0;
  fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
  console.log((res.passed ? 'PASS' : 'FAIL') + ' routes ' + res.routes.length + ', images ' + res.routes.map(r => r.route.split('/')[1] + ':' + r.loaded + '/' + r.images).join(' ') +
    '; menus inside the window ' + res.menus.filter(m => m.inside).length + '/' + res.menus.length + '; failed ' + res.failed.length + ', foreign ' + res.foreign.length + ', errors ' + res.errors.length + (res.forbidden ? '; env.snapshot -> HTTP ' + res.forbidden.http + ' ' + JSON.stringify(res.forbidden.body).slice(0, 80) : '') + '; ' + res.browser);
  process.exitCode = res.passed ? 0 : 1;   // a failing sweep fails the command that runs it
})().catch(e => { console.error(e); process.exit(1); });
