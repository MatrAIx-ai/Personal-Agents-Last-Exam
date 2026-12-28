'use strict';
// Headless-Chrome click-through of BenchGuide against the full 2025-2026 evaluation seed.
// Covers unknown and malformed addresses, in-app navigation after an MCP change, saving from a
// stale page, search, filters, dialogs, household limits, both event types as the pages show them,
// load times, and sideways scrolling at 390 px. Writes evidence/gui-clickthrough.json.
// Run from the repository root: node apps/benchguide/scripts/gui-clickthrough.cjs [screenshot folder]
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..'), RT = path.join(REPO, 'runtime');
const SHOTS = process.argv[2] || null;
const CLOCK = '2026-12-31T23:59:00-08:00';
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
  let host, agent, control, chrome, page, prof;
  try {
    const infra = new Client('benchguide', 'infra', run, stateDir, 'click-infra', { registry: prep.registry });
    await infra.initialize();
    let snap = await infra.call('env.snapshot');
    await infra.call('env.reset', { expected_version: snap.version, profile: 'sandbox' });
    snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'click-load', virtual_now: CLOCK, data: seed, binding: json('fixtures/binding.json'), policies: json('fixtures/policies.json'), bundle });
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

    // Search: typing on after a pause must not lose the text or the focus.
    const type = async t => { for (const c of t) { await page.send('Input.insertText', { text: c }); await sleep(30); } await sleep(400); await ready(); };
    const text = (sel = 'main') => page.ev(`document.querySelector(${JSON.stringify(sel)})?.innerText||''`);
    await open('/');
    await page.ev(`document.querySelector('.top-search').focus()`);
    await type('levoit '); await type('core');
    check('search keeps focus and text over a pause', await page.ev(`document.activeElement.className==='top-search'||document.activeElement.classList.contains('top-search')`) && await page.ev(`document.querySelector('.top-search').value`) === 'levoit core', await page.ev(`document.querySelector('.top-search').value`));

    // Addresses with filters or product counts that cannot be used say so.
    for (const p of ['/?max_noise=999', '/?category=foo', '/?sort=foo', '/?pick=foo', '/?max_price=-3']) {
      await open(p);
      check('unusable filter address ' + p, await h1() === 'These filters cannot be used', await h1());
    }
    await open('/compare?ids=' + seed.products.slice(0, 5).map(p => p.id).join(','));
    check('five products in a compare address', await h1() === 'Too many products to compare', await h1());

    // Dialogs.
    await open('/?category=air_purifier');
    await press('Filters & Sort');
    check('the feature filter lists readable names', await page.ev(`[...document.querySelectorAll('dialog[open] option')].some(o=>o.textContent==='Hepa H13')&&![...document.querySelectorAll('dialog[open] option')].some(o=>o.textContent.includes('_'))`));
    await press('Cancel');
    const write = async (tool, args) => agent.call(tool, { ...args, expected_version: (await list()).version, request_id: 'click-write-' + (++writes) });
    let writes = 0;
    await write('benchguide.profile.set_weights', { weights: { noise_score: 1, performance_score: 1, reliability_score: 1, value_score: 0 } });
    await open('/');
    await press('Priority weights'); await submit();
    check('weights of one third each can be saved again unchanged', !await page.ev(`!!document.querySelector('dialog[open]')`));
    await write('benchguide.profile.set_weights', { weights: seed.profile.weights });

    // Dismiss, then save: one list only, and a blank reason is refused in words.
    const x9 = 'purifier-clearair-x9';
    await open('/reviews/' + x9);
    await press('Dismiss product'); await field('reason', '   '); await submit();
    check('a blank dismissal reason is refused', /reason/i.test(await text('.form-error')) && (await list()).shortlist.some(s => s.product_id === x9), await text('.form-error'));
    await field('reason', 'Too loud'); await submit();
    await press('Save to shortlist'); await field('note', 'Second look'); await submit();
    const both = await list();
    check('saving a dismissed product takes it off the dismissed list', both.shortlist.some(s => s.product_id === x9) && !both.dismissed.some(s => s.product_id === x9) && !/Dismissed/.test(await text('.verdict-card')));

    // Household limits on the review, shortlist and compare pages.
    check('the review names the limit the product breaks', /71 dBA is over your 58 dB noise ceiling/.test(await text('.verdict-card')));
    await open(`/compare?ids=${x9},hp-skycalm-pro`);
    const mixed = await text('.compare-verdict-box');
    check('compare names broken limits and does not call catalog figures independent tests', /71 dBA is over your 58 dB noise ceiling/.test(mixed) && /Not a like-for-like/.test(mixed), mixed.replace(/\s+/g, ' '));

    // Review revision: every page says what changed and why, and the figures agree.
    const event = async (operation, payload) => { const s = await control.call('env.snapshot'); return control.call('env.apply_event', { expected_version: s.version, event: { event_id: 'click-event-' + (++writes), at: CLOCK, operation, payload } }); };
    control = new Client('benchguide', 'infra', run, stateDir, 'click-control', { registry: prep.registry });
    await control.initialize();
    await write('benchguide.shortlist.dismiss', { product_id: 'purifier-levoit-core-300', reason: 'Room is larger' });
    const s4 = await event('benchguide.review.revise', { product_id: 'vac-aeroglide-s4', revision_id: 'rev_click', new_pick_status: 'downgraded', summary: 'Battery controller failed in the long-term test.', metric_updates: { reliability_score: 4.8, overall_score: 7.1 } });
    const lv = await event('benchguide.review.revise', { product_id: 'purifier-levoit-core-300', revision_id: 'rev_click', new_pick_status: 'downgraded', summary: 'Louder after a retest.', metric_updates: { measured_noise_db_high: 61 } });
    check('review revisions are applied', s4.status === 'committed' && lv.status === 'committed', s4.status + ' ' + lv.status);
    await open('/reviews/vac-aeroglide-s4');
    const verdict = await text('.verdict-card');
    check('the review leads with the change and its reason', /changed from Top Pick to Downgraded\. Battery controller failed/.test(verdict) && verdict.indexOf('Latest review update') < verdict.indexOf('Review summary'), verdict.replace(/\s+/g, ' ').slice(0, 260));
    check('review dates carry the year', /Dec 31, 2026/.test(verdict));
    check('no button text is cut off', await page.ev(`[...document.querySelectorAll('.toc-actions .btn')].every(b=>{const r=document.createRange();r.selectNodeContents(b);return r.getBoundingClientRect().width<=b.clientWidth})`));
    await shot('review-downgraded');
    await open('/shortlist');
    const lists = await text();
    check('the shortlist and the dismissed list say what changed', /Review updated since you saved it[^\n]*changed from Top Pick to Downgraded/.test(lists) && /Review updated since you dismissed it[^\n]*Louder after a retest/.test(lists));
    await shot('shortlist-downgraded');
    await open('/reviews/purifier-levoit-core-300');
    check('the spec table shows the changed noise figure as current', await page.ev(`[...document.querySelectorAll('main tr')].some(r=>/High \\(current\\)/.test(r.innerText)&&/61 dBA/.test(r.innerText))`));
    await open('/compare?ids=purifier-levoit-core-300,purifier-pureleaf-s1');
    check('compare shows the same changed figure', await page.ev(`[...document.querySelectorAll('.compare-table tr')].some(r=>/High mode/.test(r.innerText)&&/61 dBA/.test(r.innerText))`));

    // Catalog publication.
    const item = { ...structuredClone(seed.products.find(p => p.id === 'purifier-hushflow-p4')), id: 'purifier-click-new', name: 'Click New Purifier', price_usd: 450.4, asset_ids: [], measurements: [] };
    item.revisions = [{ revision_id: 'rev_1', published_at: '2026-12-31T09:00:00-08:00', pick_status: item.pick_status, summary: 'First review published.' }];
    const pub = await event('benchguide.catalog.publish', item);
    await open('/');
    check('a published product joins the list', pub.status === 'committed' && await page.ev(`!!document.querySelector('tr[data-product-id="purifier-click-new"]')`), pub.status + ' ' + (pub.message || ''));
    await open('/reviews/purifier-click-new');
    check('a published product has a review page', /Click New Purifier/.test(await h1()), await h1());
    check('a price with cents is not rounded to the cap it breaks', /\$450\.40 is over your \$450 price cap/.test(await text('.verdict-card')));

    // Hardening regressions: double-tap guard, Back scroll + dialog close + search sync,
    // scrolled toast visibility, field-specific limits, keyboard focus retention, and offline UX.
    const mouseClick = async (x, y) => {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    await open('/');
    const wBox = await page.ev(`(()=>{const r=document.querySelector('[data-focus-key="header-weights"]').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
    await mouseClick(wBox.x, wBox.y);
    await sleep(40);
    await mouseClick(wBox.x, wBox.y);
    await sleep(60);
    check('modal double-tap at opener coordinates does not dismiss or click through', await page.ev(`!!document.querySelector('dialog[open]')`));
    const cancelBox = await page.ev(`(()=>{const b=[...document.querySelectorAll('dialog[open] button')].find(x=>x.innerText==='Cancel');const r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
    await mouseClick(cancelBox.x, cancelBox.y);
    await sleep(40);
    await mouseClick(cancelBox.x, cancelBox.y);
    await sleep(60);
    check('modal close restores focus to opener without reopening or click-through', !await page.ev(`!!document.querySelector('dialog[open]')`) && await page.ev(`document.activeElement?.dataset?.focusKey==='header-weights'`));

    // Field-specific validation limits
    await press('Filters & Sort');
    await field('max_noise_db_high', '999');
    await submit();
    check('filter dialog names noise range on invalid noise ceiling', /0 and 120/.test(await text('.form-error')) && await page.ev(`!!document.querySelector('dialog[open]')`), await text('.form-error'));
    await press('Cancel');
    await press('Priority weights');
    for (const f of ['weights.noise_score', 'weights.performance_score', 'weights.reliability_score', 'weights.value_score']) await field(f, '0');
    await submit();
    check('weights dialog refuses all-zero weights with clear message', /greater than 0/i.test(await text('.form-error')), await text('.form-error'));
    await press('Cancel');

    // badInput on optional number field must refuse rather than silently clear saved constraint
    await press('Priority weights');
    await page.ev(`{const i=document.querySelector('dialog[open] [data-field="constraints.max_price_usd"]');i.value='';i.focus()}`);
    await page.send('Input.insertText', { text: '10--2' });
    await submit();
    check('badInput on optional price cap is refused rather than silently cleared', /Hard price cap.*valid number/i.test(await text('.form-error')) && await page.ev(`!!document.querySelector('dialog[open]')`), await text('.form-error'));
    await press('Cancel');

    // Partial-edit stale_version merge in Priority weights preserves untouched external MCP edit
    await press('Priority weights');
    await field('weights.noise_score', '0.5');
    await write('benchguide.profile.set_weights', { constraints: { max_noise_db_high: 58, max_price_usd: 410, required_features: [] } });
    await submit();
    check('partial-edit weights stale_version refreshes untouched price cap', await err() === 'stale_version' && await page.ev(`document.querySelector('dialog[open] [data-field="constraints.max_price_usd"]').value`) === '410');
    await submit();
    const profAfter = (await agent.call('benchguide.profile.get_weights', {})).profile;
    check('partial-edit weights second save keeps external MCP price cap 410', !await page.ev(`!!document.querySelector('dialog[open]')`) && profAfter.constraints.max_price_usd === 410, JSON.stringify(profAfter.constraints));
    await write('benchguide.profile.set_weights', { weights: seed.profile.weights, constraints: seed.profile.constraints });

    // >200-char search shows friendly 200-char toast without wiping the catalog
    await open('/');
    await page.ev(`{const s=document.querySelector('.top-search');s.value='q'.repeat(205);s.dispatchEvent(new Event('input'))}`);
    await sleep(320);
    const longSearch = await page.ev(`({rows:document.querySelectorAll('tr[data-product-id]').length,toast:document.querySelector('.bg-toast')?.innerText||''})`);
    check('search over 200 chars names 200-char limit without wiping catalog', longSearch.rows > 0 && /200/.test(longSearch.toast), JSON.stringify(longSearch));
    await page.ev(`{const s=document.querySelector('.top-search');s.value='';s.dispatchEvent(new Event('input'))}`);
    await sleep(260); await ready();

    // Submit focus restoration on /shortlist recreated button
    await open('/shortlist');
    const firstShortBtnKey = await page.ev(`document.querySelector('[data-focus-key^="shortlist-save-"]')?.dataset.focusKey||''`);
    await page.ev(`{const b=document.querySelector('[data-focus-key="${firstShortBtnKey}"]');b.focus();b.click()}`);
    await until(`!!document.querySelector('dialog[open]')`);
    await submit();
    check('submitting /shortlist note dialog restores focus to recreated button', Boolean(firstShortBtnKey) && await page.ev(`document.activeElement?.dataset?.focusKey===${JSON.stringify(firstShortBtnKey)}`), firstShortBtnKey);
    await open('/reviews/' + x9);
    await press('Edit shortlist note');
    await field('note', 'a'.repeat(305));
    await submit();
    check('shortlist note over 300 chars reports exact limit', /300/.test(await text('.form-error')), await text('.form-error'));
    await press('Cancel');
    await press('Dismiss product');
    await field('reason', 'b'.repeat(245));
    await submit();
    check('dismissal reason over 240 chars reports exact limit', /240/.test(await text('.form-error')), await text('.form-error'));
    await press('Cancel');

    // Viewport-visible toast when scrolled down
    await page.ev(`window.scrollTo(0, 600)`);
    await sleep(120);
    await press('Edit shortlist note');
    await field('note', 'Scrolled save check');
    await submit();
    const toastInfo = await page.ev(`(()=>{const el=document.querySelector('.bg-toast');if(!el||el.hidden)return null;const r=el.getBoundingClientRect();return {text:el.innerText,inView:r.top>=0&&r.bottom<=innerHeight+1&&r.width>0}})()`);
    check('scrolled shortlist save shows viewport-visible confirmation toast', Boolean(toastInfo && toastInfo.inView && /Saved/.test(toastInfo.text)), JSON.stringify(toastInfo));

    // Back scroll restoration, dialog close on Back, and search-Back sync
    await open('/');
    await page.ev(`window.scrollTo(0, 420)`);
    await sleep(200);
    await page.ev(`document.querySelector('a.product-cell-link').click()`);
    await until(`location.pathname.startsWith('/reviews/')`);
    await ready();
    await press('Dismiss product');
    check('dialog opens before Back navigation test', await page.ev(`!!document.querySelector('dialog[open]')`));
    await page.ev(`history.back()`);
    await until(`location.pathname==='/'&&document.querySelectorAll('tr[data-product-id]').length>0`);
    await sleep(200);
    const afterBack = await page.ev(`({dialogOpen:!!document.querySelector('dialog[open]'),scrollY:Math.round(window.scrollY)})`);
    check('Back closes open dialog and restores prior catalog scroll position', !afterBack.dialogOpen && afterBack.scrollY >= 320, JSON.stringify(afterBack));

    // Keyboard focus retention on Refresh and catalog preset pills
    await page.ev(`document.querySelector('[data-focus-key="header-refresh"]').focus()`);
    await page.ev(`document.querySelector('[data-focus-key="header-refresh"]').click()`);
    await sleep(150); await ready();
    check('activating Refresh retains keyboard focus on Refresh', await page.ev(`document.activeElement?.dataset?.focusKey==='header-refresh'`));
    await page.ev(`document.querySelector('[data-focus-key="preset-air_purifier"]').focus()`);
    await page.ev(`document.querySelector('[data-focus-key="preset-air_purifier"]').click()`);
    await until(`location.search.includes('category=air_purifier')`);
    await ready();
    check('activating catalog preset pill retains keyboard focus', await page.ev(`document.activeElement?.dataset?.focusKey==='preset-air_purifier'`));

    // Review Sections TOC #hash anchor jumps to section without snapping scroll back to 0
    await open('/reviews/purifier-levoit-core-300');
    await page.ev(`document.querySelector('.toc-links a[href="#changelog"]').click()`);
    await sleep(250);
    const tocJump = await page.ev(`({hash:location.hash,scrollY:Math.round(window.scrollY)})`);
    check('Review Sections TOC #changelog anchor scrolls to section instead of snapping to 0', tocJump.hash === '#changelog' && tocJump.scrollY > 200, JSON.stringify(tocJump));

    // Offline UX: plain connection error (never raw "Failed to fetch" or false "not found") and Try again recovery
    await open('/');
    await page.send('Network.enable');
    await page.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await page.ev(`document.querySelector('a.product-cell-link').click()`);
    await until(`document.querySelector('[data-message-view]')?.dataset.messageView==='load-error'`);
    const offBody = await text();
    check('offline navigation shows plain connection error without Failed to fetch or Not found', /Cannot connect to BenchGuide/i.test(offBody) && !/Failed to fetch/i.test(offBody) && !/Product review not found/i.test(offBody), offBody.replace(/\s+/g, ' ').slice(0, 180));
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await press('Try again');
    await until(`document.querySelector('[data-message-view]')===null&&document.querySelector('.verdict-card')!==null`);
    check('Try again recovers cleanly once back online', !await view() && /Review/.test(await h1()), await h1());

    // Phone width.
    await size(390, 844);
    for (const p of ['/', '/no-such-page', '/compare', '/shortlist', '/reviews/' + seed.products[0].id]) {
      await open(p);
      const w = await page.ev('document.documentElement.scrollWidth');
      check('no sideways scroll at 390 px on ' + p, w <= 390, w + ' px');
      if (p === '/') await shot('catalog-phone');
      if (p === '/no-such-page') await shot('not-found-phone');
    }
    await size(1280, 900);
    await open('/');
    await shot('catalog-desktop');
    check('no uncaught page errors', page.errors.length === 0, page.errors.slice(0, 2).join(' / '));
  } finally {
    page?.close();
    if (chrome) { const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, sleep(3000)]); }
    await agent?.close(); await control?.close(); await host?.close(); prep.cleanup();
    for (const d of [stateDir, prof]) if (d) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  const failed = results.filter(r => !r.ok).length;
  fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify({ tested_at: new Date().toISOString(), seed: 'fixtures/eval-2025-2026.json', passed: results.length - failed, failed, checks: results }, null, 2) + '\n');
  console.log(`${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
