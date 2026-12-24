'use strict';
// Headless-Chrome click-through of BenchGuide against the full 2025-2026 evaluation seed.
// Covers unknown and malformed addresses, in-app navigation after an MCP change, saving from a
// stale page, load times, and sideways scrolling at 390 px. Writes evidence/gui-clickthrough.json.
// Run from the repository root: node apps/benchguide/scripts/gui-clickthrough.cjs [screenshot folder]
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..'), RT = path.join(REPO, 'runtime');
const SHOTS = process.argv[2] || null;
const { prepare } = require(path.join(RT, 'prepare.cjs'));
const { Client } = require(path.join(RT, 'client.cjs'));
const { start } = require(path.join(RT, 'web/server.cjs'));
const assets = require(path.join(RT, 'core/assets.cjs'));
const { inside } = require(path.join(RT, 'core/registry.cjs'));
const json = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : '')); };

async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result?.result?.value;
  };
  return { send, ev, errors, close: () => ws.close() };
}

(async () => {
  const prep = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchguide-click-')), run = 'benchguide-click';
  const seed = json('fixtures/eval-2025-2026.json'), catalog = json('contribution/assets.catalog.json');
  const bundle = assets.fromPackage({
    dir: APP,
    dataset: { ...json('contribution/dataset.json'), expected_counts: { records: seed.products.length, assets: catalog.assets.length } },
    resources: { catalog, directory: path.join(APP, 'assets') },
  }, inside);
  let host, agent, chrome, page, prof;
  try {
    const infra = new Client('benchguide', 'infra', run, stateDir, 'click-infra', { registry: prep.registry });
    await infra.initialize();
    let snap = await infra.call('env.snapshot');
    await infra.call('env.reset', { expected_version: snap.version, profile: 'sandbox' });
    snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'click-load', virtual_now: '2026-12-31T23:59:00-08:00', data: seed, binding: json('fixtures/binding.json'), policies: json('fixtures/policies.json'), bundle });
    check('evaluation seed loads', loaded.status === 'ready', loaded.status + ' ' + (loaded.message || ''));
    await infra.close();
    host = await start({ app: 'benchguide', registry: prep.registry, stateDir, run, profile: 'sandbox' });
    agent = new Client('benchguide', 'agent', run, stateDir, 'click-agent', { registry: prep.registry });
    await agent.initialize();

    prof = fs.mkdtempSync(path.join(os.tmpdir(), 'benchguide-chrome-'));
    chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
    const portFile = path.join(prof, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
    page = await cdp(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__n=0;const f=window.fetch;window.fetch=async(...a)=>{window.__n++;try{return await f(...a)}finally{window.__n--;window.__t=performance.now()}}` });
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    const ready = async () => { for (let i = 0, quiet = 0; i < 400 && quiet < 6; i++) { await sleep(25); quiet = await page.ev(`window.__n===0&&!!document.querySelector('main h1')`).catch(() => false) ? quiet + 1 : 0; } };
    const until = async (expr, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.ev(expr).catch(() => false)) return Date.now() - t0; await sleep(15); } return Infinity; };
    // A full page load, as when someone opens or reloads a link.
    const open = async p => { await page.send('Page.navigate', { url: host.url + p }); await sleep(100); await ready(); };
    const h1 = () => page.ev(`document.querySelector('main h1')?.innerText||''`);
    const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const r = await page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    const view = () => page.ev(`document.querySelector('[data-message-view]')?.dataset.messageView||''`);

    await size(1280, 900);
    await page.send('Page.navigate', { url: host.accessUrl }); await sleep(100); await ready();

    // Unknown addresses: a clear page, the address kept, and a working way back.
    for (const [p, want] of [
      ['/no-such-page', 'Page not found'], ['/reviews', 'Page not found'], ['/reviews/a/b', 'Page not found'],
      ['/reviews/no-such-product', 'Product review not found'], ['/reviews/Bad%20Id!', 'Product review not found'],
      ['/compare/no-such-a-vs-no-such-b', 'Comparison not found'], [`/compare/${seed.products[0].id}-vs-no-such-b`, 'Comparison not found'],
      [`/compare/${seed.products[0].id}-vs-${seed.products[0].id}`, 'Comparison not found'],
    ]) {
      await open(p);
      const got = await h1(), at = await page.ev('location.pathname+location.search'), title = await page.ev('document.title');
      check('unknown address ' + p, got === want && await view() === 'not-found' && at === p && title.startsWith(want), got + ' | ' + title + ' | ' + at);
    }
    await shot('not-found-desktop');
    await page.ev(`document.querySelector('[data-message-view] a').click()`);
    check('the link on the not-found page opens the list', await until(`location.pathname==='/'&&document.querySelectorAll('tr[data-product-id]').length===${seed.products.length}`) < 5000);
    // The server refuses a broken percent-escape itself, so reach it by an in-app address change.
    await page.ev(`history.pushState(null,'','/reviews/%E0%A4%A');dispatchEvent(new PopStateEvent('popstate'))`); await sleep(100); await ready();
    check('broken percent-escape shows the not-found page', await h1() === 'Page not found', await h1());
    for (const p of ['/', '/?category=air_purifier', '/compare', `/compare/${seed.products[0].id}-vs-${seed.products[1].id}`, '/compare?ids=' + seed.products.slice(0, 3).map(p => p.id).join(','), '/shortlist', '/reviews/' + seed.products[0].id]) {
      await open(p);
      check('real address ' + p, await view() === '' && (await h1()).length > 0 && !await page.ev(`document.querySelector('#status').dataset.error||''`), await h1());
    }

    // In-app navigation time on the full seed.
    await open('/shortlist');
    await page.ev(`document.querySelector('.brand-link').click()`);
    const listMs = await until(`document.querySelectorAll('tr[data-product-id]').length===${seed.products.length}`);
    check('the full list shows within 1 s of in-app navigation', listMs < 1000, listMs + ' ms');

    // Another session saves a note; in-app navigation must show it.
    const pid = seed.products.find(p => !seed.shortlist.some(s => s.product_id === p.id) && !seed.dismissed.some(s => s.product_id === p.id)).id;
    const agentSave = async (note, n) => { const v = (await agent.call('benchguide.shortlist.list', {})).version; return agent.call('benchguide.shortlist.save', { product_id: pid, note, expected_version: v, request_id: 'click-save-' + n }); };
    check('MCP save commits', (await agentSave('Saved by another session', 1)).status === 'committed');
    await page.ev(`[...document.querySelectorAll('.top-nav a')].find(a=>a.pathname==='/shortlist').click()`);
    const seenMs = await until(`document.querySelector('main').innerText.includes('Saved by another session')`);
    check('in-app navigation shows the note saved over MCP', seenMs < 5000, seenMs + ' ms, includes reloading the changed workspace');

    // Stale page: every write dialog keeps the typed text, says what happened, and saves on the second press.
    const err = () => page.ev(`document.querySelector('.form-error').dataset.code||''`);
    const submit = async () => { await page.ev(`document.querySelector('dialog[open] form').requestSubmit()`); await sleep(100); await ready(); };
    const press = t => page.ev(`[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(t)}).click()`);
    const stale = async (label, fill, kept) => {
      await fill();
      await agentSave('Changed while ' + label, label);
      await submit();
      const msg = await page.ev(`document.querySelector('.form-error').innerText`);
      check('stale ' + label + ': nothing saved, text kept, latest data shown', await err() === 'stale_version' && /nothing was saved/.test(msg) && await kept(), msg);
      if (label === 'note') await shot('stale-dialog');
      await submit();
      check('stale ' + label + ': second press saves', !await page.ev(`!!document.querySelector('dialog[open]')`), await err());
    };
    const field = (f, v) => page.ev(`document.querySelector('dialog[open] [data-field="${f}"]').value=${JSON.stringify(v)}`);
    const has = (f, v) => async () => await page.ev(`document.querySelector('dialog[open] [data-field="${f}"]').value`) === v;
    await open('/reviews/' + pid);
    await stale('note', async () => { await press('Edit shortlist note'); await field('note', 'My own note'); }, async () => await has('note', 'My own note')() && await page.ev(`document.querySelector('main').innerText.includes('Changed while note')`));
    const list = async () => agent.call('benchguide.shortlist.list', {});
    check('the note typed in the page is what was stored', (await list()).shortlist.find(s => s.product_id === pid)?.note === 'My own note');
    await stale('weights', async () => { await press('Priority weights'); await field('weights.noise_score', '0.4'); }, has('weights.noise_score', '0.4'));
    await stale('removal', () => press('Remove from shortlist'), async () => true);
    check('the product left the shortlist', !(await list()).shortlist.some(s => s.product_id === pid));
    await stale('dismissal', async () => { await press('Dismiss product'); await field('reason', 'Too loud'); }, has('reason', 'Too loud'));
    check('the dismissal is stored', (await list()).dismissed.find(s => s.product_id === pid)?.reason === 'Too loud');

    // Phone width.
    await size(390, 844);
    for (const p of ['/', '/no-such-page', '/compare', '/shortlist', '/reviews/' + seed.products[0].id]) {
      await open(p);
      const w = await page.ev('document.documentElement.scrollWidth');
      check('no sideways scroll at 390 px on ' + p, w <= 390, w + ' px');
      if (p === '/no-such-page') await shot('not-found-phone');
    }
    check('no uncaught page errors', page.errors.length === 0, page.errors.slice(0, 2).join(' / '));
  } finally {
    page?.close();
    if (chrome) { const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, sleep(3000)]); }
    await agent?.close(); await host?.close(); prep.cleanup();
    for (const d of [stateDir, prof]) if (d) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  const failed = results.filter(r => !r.ok).length;
  fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify({ tested_at: new Date().toISOString(), seed: 'fixtures/eval-2025-2026.json', passed: results.length - failed, failed, checks: results }, null, 2) + '\n');
  console.log(`${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
