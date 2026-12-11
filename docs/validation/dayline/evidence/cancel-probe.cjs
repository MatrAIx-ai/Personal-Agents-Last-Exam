'use strict';
// Checks the rule apps/dayline/tests/browser.cjs uses for requests the browser cancels when the test itself reloads a
// page. The suite's own runs exercise it too (each report lists its cancelled requests); this probe checks it on a local
// page, where the outcome of every request is known in advance.
// It copies the suite's three handlers (framenavigated, request, requestfailed in watch()) and the leave counter of
// reload(); it does not cover reload()'s recovery marking or the tab-close path. Two reloads:
// - reload 1 cancels load 1's slow picture and fetches: accepted;
// - load 2's own picture is aborted with net::ERR_ABORTED: a failure;
// - load 2's long fetch, tagged at reload 1, is cancelled by reload 2: accepted (it belongs to the page reload 2 leaves).
// From the repository root, after npm ci and npx playwright install chromium:
//   node docs/validation/dayline/evidence/cancel-probe.cjs [PORT]   (default 4441; output in cancel-probe.txt)
const http = require('http'), {chromium} = require('playwright');
const port = Number(process.argv[2] || 4441); let loads = 0;
const svg = s => { s.setHeader('content-type', 'image/svg+xml'); s.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'); };
const server = http.createServer((q, s) => {
  if (q.url === '/') { loads++; s.setHeader('content-type', 'text/html'); return s.end(`<img src="/slow.svg?load=${loads}"><img src="/new-only.svg?load=${loads}"><script>fetch('/slow-api?load=${loads}'); fetch('/very-slow?load=${loads}')</script>`); }
  if (q.url.startsWith('/very-slow')) return setTimeout(() => svg(s), 20000);
  if (q.url.startsWith('/slow')) return setTimeout(() => svg(s), 2500);
  svg(s);
}).listen(port, '127.0.0.1');
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage(), network = [];
  page.on('framenavigated', f => { if (f === page.mainFrame() && page.leaving === 'old') page.leaving = 'new'; });
  page.on('request', r => { if (page.leaving === 'new') r.newPageOf = page.leaves; });
  page.on('requestfailed', r => {
    const failure = r.failure()?.errorText || 'failed', path = new URL(r.url()).pathname + new URL(r.url()).search;
    if (page.leaving && failure === 'net::ERR_ABORTED' && r.newPageOf !== page.leaves && r.resourceType() !== 'document') network.push({path, type: r.resourceType(), cancelled: true});
    else network.push({path, type: r.resourceType(), failure});
  });
  const reload = async () => { page.leaves = (page.leaves || 0) + 1; page.leaving = 'old'; try { await page.reload(); } finally { page.leaving = false; } };
  await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'domcontentloaded'});
  await page.waitForTimeout(300); // load 1's slow picture and fetches are in flight
  await page.route('**/new-only.svg?load=2', r => r.abort('aborted')); // load 2's own request fails
  await reload(); // reload 1: load 2 is shown; its very-slow fetch is still in flight
  await reload(); // reload 2 cancels load 2's very-slow fetch
  page.removeAllListeners('requestfailed');
  const version = browser.version();
  await browser.close(); server.close();
  let pw = '?'; try { pw = require('playwright/package.json').version; } catch { /* version unknown */ }
  console.log('browser: Chromium ' + version + ' (Playwright ' + pw + ')');
  console.log(JSON.stringify(network));
  const has = (path, cancelled) => network.some(x => x.path === path && (cancelled ? x.cancelled : x.failure === 'net::ERR_ABORTED'));
  const ok = has('/slow.svg?load=1', true) && has('/slow-api?load=1', true) && has('/very-slow?load=1', true) && has('/new-only.svg?load=2', false)
    && has('/very-slow?load=2', true) && network.filter(x => !x.cancelled).length === 1;
  console.log(ok ? 'PROBE PASS: the old page\'s cancelled requests are accepted, including one tagged at the earlier reload; the reloaded page\'s aborted request is a failure' : 'PROBE FAIL');
  process.exitCode = ok ? 0 : 1;
})();
