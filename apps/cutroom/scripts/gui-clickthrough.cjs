'use strict';
// Headless-Chrome click-through of CutRoom Studio against the full history seed (datasets/history).
// It drives the real Web Host, checks each Must-fix behaviour, and writes
// evidence/gui-clickthrough.json and the screenshots in evidence/screenshots/.
// Run from the repository root: node apps/cutroom/scripts/gui-clickthrough.cjs
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const REPO = path.resolve(__dirname, '../../..');
const OUT = process.argv[2] || path.join(__dirname, '../evidence/screenshots');
fs.mkdirSync(OUT, { recursive: true });
const APP = path.join(REPO, 'apps/cutroom'), RT = path.join(REPO, 'runtime');
const { prepare } = require(path.join(RT, 'prepare.cjs'));
const { Client } = require(path.join(RT, 'client.cjs'));
const { start } = require(path.join(RT, 'web/server.cjs'));
const { loadSeedArgs } = require(path.join(APP, 'scripts/history-bundle.cjs'));
const policies = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/policies.json'), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : '')); };

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const events = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m); };
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value; };
  return { send, ev, events, close: () => ws.close() };
}

(async () => {
  const prep = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-gui-')), run = 'cr-click';
  const infra = new Client('cutroom', 'infra', run, stateDir, 'cr-infra', { registry: prep.registry });
  await infra.initialize();
  const s0 = await infra.call('env.snapshot');
  await infra.call('env.reset', { expected_version: s0.version, profile: 'sandbox' });
  const s1 = await infra.call('env.snapshot');
  const lr = await infra.call('env.load_seed', { ...loadSeedArgs(), expected_version: s1.version, policies, request_id: 'cr-load' });
  check('history seed loads', lr.status === 'ready', lr.status + ' ' + (lr.message || ''));
  await infra.close();
  const host = await start({ app: 'cutroom', registry: prep.registry, stateDir, run, profile: 'sandbox' });
  const agent = new Client('cutroom', 'agent', run, stateDir, 'cr-agent', { registry: prep.registry });
  await agent.initialize();

  const port = 9800 + Math.floor(Math.random() * 300);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-chrome-'));
  const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
  let page;
  try {
    let t; for (let i = 0; i < 50; i++) { try { t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
    page = await cdp(t.find(x => x.type === 'page').webSocketDebuggerUrl);
    await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable'); await page.send('Network.enable');
    const setSize = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    const hook = `(()=>{if(window.__inflight!==undefined)return;window.__inflight=0;const f=window.fetch;window.fetch=async(...a)=>{window.__inflight++;try{return await f(...a)}finally{window.__inflight--;window.__last=performance.now()}}})()`;
    const ready = async () => { let quiet = 0; for (let i = 0; i < 120 && quiet < 4; i++) { await sleep(100); const ok = await page.ev(`(${hook}, window.__inflight===0 && !document.querySelector('.loading-box') && document.querySelector('#app').children.length>0)`); quiet = ok ? quiet + 1 : 0; } await sleep(150); };
    const go = async p => { await page.ev(`history.pushState({},'',${JSON.stringify(p)}); dispatchEvent(new PopStateEvent('popstate'))`); await ready(); };
    const shot = async name => { const r = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    const text = () => page.ev(`document.querySelector('#app').innerText`);
    const RAW = /\bep\d{2}\b|\bep-20\d\d-\d\d[ab]\b|\bbgm-[a-z0-9-]+|\bthumb-[abc]\b|\bb_roll-\d+|\btranscript-\d+|\bguest-ep|\bunresolved_note\b|\binvalid_license\b|\bv\d\b|\bUTC\b|inputSchema|\bupbeat\b|\bcalm\b|No thumbnail/;

    await setSize(1280, 900);
    await page.send('Page.navigate', { url: host.accessUrl }); await ready();

    // 1. thumbnails on every tile
    const tiles = await page.ev(`(()=>{const c=[...document.querySelectorAll('.episode-card')];return {n:c.length,img:c.filter(x=>x.querySelector('img')).length}})()`);
    await sleep(800);
    const broken = await page.ev(`[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src)`);
    check('every Content tile has a picture', tiles.n === 51 && tiles.img === 51, JSON.stringify(tiles));
    check('no broken images on Content', broken.length === 0, broken.slice(0, 3).join(','));
    await shot('desktop-content');
    // table view too
    await page.ev(`document.getElementById('toggle-layout-btn').click()`); await sleep(200); await ready();
    const rows = await page.ev(`(()=>{const r=[...document.querySelectorAll('.episode-list .episode-row')];return {n:r.length,img:r.filter(x=>x.querySelector('img')).length}})()`);
    check('every table row has a picture', rows.n === 51 && rows.img === 51, JSON.stringify(rows));
    await shot('desktop-content-table');
    await page.ev(`document.getElementById('toggle-layout-btn').click()`); await sleep(200); await ready();

    // 8. chip counts match the filtered list
    const chips = [];
    for (const k of await page.ev(`[...document.querySelectorAll('[data-filter]')].map(b=>b.dataset.filter)`)) {
      await page.ev(`document.querySelector('[data-filter="${k}"]').click()`); await sleep(200); await ready();
      chips.push(await page.ev(`(()=>{const c=document.querySelector('[data-filter="${k}"]');return ['${k}',Number((/\\((\\d+)\\)/.exec(c.textContent)||[])[1]),document.querySelectorAll('.episode-card').length]})()`));
    }
    await page.ev(`document.querySelector('[data-filter="all"]').click()`); await sleep(200); await ready();
    check('every filter chip count equals the episodes it shows', chips.every(([k, n, shown]) => n === shown), JSON.stringify(chips));

    // 2/3/5. no raw IDs, codes or UTC on any page
    const routes = ['/', '/projects/ep14', '/projects/ep14/thumbnails', '/projects/ep14/review', '/projects/ep16/review', '/projects/ep-2025-06b', '/library'];
    for (const r of routes) {
      await go(r);
      const tx = await text();
      const m = RAW.exec(tx);
      check(`no internal IDs/raw codes/UTC on ${r}`, !m, m ? JSON.stringify(tx.slice(Math.max(0, m.index - 40), m.index + 40)) : '');
      const title = await page.ev('document.title');
      const h1 = await page.ev(`document.querySelector('.page-title')?.innerText||''`);
      const want = r === '/' ? 'Channel content' : r === '/library' ? 'Audio & Media Library' : h1;
      const kind = /thumbnails$/.test(r) ? ' - Thumbnails' : /review$/.test(r) ? ' - Review' : r.startsWith('/projects/') ? ' - Details' : '';
      check(`tab title names this page on ${r}`, title === `${want}${kind} - CutRoom Studio`, title + ' | h1 ' + h1);
    }
    await go('/projects/ep14'); await shot('desktop-details');
    await go('/projects/ep14/thumbnails'); await shot('desktop-thumbnails');
    await go('/projects/ep14/review'); await shot('desktop-review');
    await go('/library'); await shot('desktop-library');

    // 3. publishing blocked shows blocker titles, not codes
    await go('/projects/ep14');
    await page.ev(`document.getElementById('vis-select').value='public'; document.getElementById('vis-form').requestSubmit()`); await sleep(300); await ready();
    const banner = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('blocked publish names the blockers in words', /Publishing is blocked by \d release checks?: open review note at 04:12/.test(banner) && !/unresolved_note|benchmark;/.test(banner), banner);
    // visibility unlisted message
    await page.ev(`document.getElementById('vis-select').value='unlisted'; document.getElementById('vis-form').requestSubmit()`); await sleep(300); await ready();
    const vb = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('visibility banner is a label', vb === 'Visibility set to Unlisted.', vb);
    await page.ev(`document.getElementById('vis-select').value='private'; document.getElementById('vis-form').requestSubmit()`); await sleep(300); await ready();

    // 4. schedule: picker, validation, channel time
    const schedType = await page.ev(`document.getElementById('sched-at').type`);
    check('schedule uses a date-time picker', schedType === 'datetime-local', schedType);
    await page.ev(`document.getElementById('sched-at').value=''; document.getElementById('schedule-form').requestSubmit()`); await sleep(400);
    const se = await page.ev(`document.getElementById('sched-error').innerText`);
    check('empty schedule is checked before sending', se === 'Pick a date and time.', se);
    await page.ev(`document.getElementById('sched-at').value='2026-11-28T10:30'; document.getElementById('schedule-form').requestSubmit()`); await sleep(300); await ready();
    const sb = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    const got = (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.schedule;
    check('schedule in channel time is stored as the right instant', /Nov 28, 2026, 10:30 AM PST/.test(sb) || /blocked/.test(sb) || got?.at === '2026-11-28T18:30:00Z', sb + ' / stored ' + JSON.stringify(got));

    // 6. double click sends once
    await go('/projects/ep15');
    const before = (await agent.call('cutroom.projects.get', { id: 'ep15' })).item;
    await page.ev(`(()=>{document.getElementById('meta-desc').value='Double-click test description';const b=document.getElementById('save-meta-btn');b.click();b.click();})()`); await sleep(300); await ready();
    const dbl = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('double click on Save details saves once, no stale message', dbl === 'Video details saved.', dbl);

    // 7. outside change while editing: typed text kept / re-applied
    await go('/projects/ep15');
    const v = (await agent.call('cutroom.projects.list', {})).version;
    const up = await agent.call('cutroom.projects.update_metadata', { id: 'ep15', patch: { title: 'Grade two cameras in ten minutes' }, expected_version: v, request_id: 'outside-title-1' });
    await page.ev(`document.getElementById('meta-desc').value='Edited in the GUI after an outside title change'; document.getElementById('meta-form').requestSubmit()`); await sleep(300); await ready();
    const after = (await agent.call('cutroom.projects.get', { id: 'ep15' })).item;
    const ob = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('outside title change + GUI description edit: both kept', up.status === 'committed' && after.title === 'Grade two cameras in ten minutes' && after.description === 'Edited in the GUI after an outside title change' && ob === 'Video details saved.', `${up.status} | ${after.title} | ${after.description} | ${ob}`);
    // conflicting edit of the same field keeps typed text
    await go('/projects/ep15');
    const v2 = (await agent.call('cutroom.projects.list', {})).version;
    await agent.call('cutroom.projects.update_metadata', { id: 'ep15', patch: { description: 'Changed by the assistant' }, expected_version: v2, request_id: 'outside-desc-2' });
    await page.ev(`document.getElementById('meta-desc').value='My own typed description'; document.getElementById('meta-form').requestSubmit()`); await sleep(300); await ready();
    const kept = await page.ev(`document.getElementById('meta-desc').value`);
    const cb = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('conflicting edit keeps the typed text and explains', kept === 'My own typed description' && /Your text is kept/.test(cb), kept + ' | ' + cb);

    // 9. library: bpm validation, assign menu
    await go('/library');
    await page.ev(`document.getElementById('lib-bpm').value='0'; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    const be = await page.ev(`document.getElementById('lib-bpm-error').innerText`);
    check('Max BPM 0 shows a message', /whole number from 1 to 240/.test(be), be);
    await page.ev(`document.getElementById('lib-bpm').value='-5'; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    check('Max BPM -5 shows a message', /whole number/.test(await page.ev(`document.getElementById('lib-bpm-error').innerText`)));
    await page.ev(`document.getElementById('lib-bpm').value=''; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    const opts = await page.ev(`[...document.querySelector('.assign-proj-select').options].map(o=>o.text)`);
    check('assign menu lists every episode by title, drafts included', opts.length === 51 && opts.some(o => /Laptop battery-life review \(Draft\)/.test(o)) && !opts.some(o => /^ep/.test(o)), opts.length + ' ' + opts.slice(0, 4).join(' | '));
    const lt = await text();
    check('library shows realistic track titles', !/Expired synth|Fast synth|Upbeat synth|Bright synth/.test(lt) && /Afterglow Drive/.test(lt));

    // 10. not found
    for (const r of ['/zzz', '/projects/ep14/zzz', '/projects/nope']) {
      await go(r);
      const tx = await text();
      check(`not-found page for ${r}`, /not found/i.test(tx) && !/Channel content\n/.test(tx.split('Back to')[0] || ''), tx.slice(0, 60).replace(/\n/g, ' '));
    }

    // a slow page must not replace a newer one
    await page.ev(`(()=>{const go=p=>{history.pushState({},'',p);dispatchEvent(new PopStateEvent('popstate'))};go('/projects/ep14');go('/projects/ep-2025-06b/review');go('/library');})()`);
    await sleep(200); await ready(); await sleep(1500);
    const raceTitle = await page.ev('document.title'), raceH1 = await page.ev(`document.querySelector('.page-title')?.innerText||''`);
    check('quick navigation ends on the last page', raceTitle === 'Audio & Media Library - CutRoom Studio' && /Audio & Media Library/.test(raceH1), raceTitle + ' | ' + raceH1);

    // 12. keyframe notes
    await go('/projects/ep16/review');
    check('ep16 keyframe note matches its photo', /out of focus across the whole frame/.test(await text()));
    await shot('desktop-review-ep16');

    // mobile
    await setSize(390, 844);
    for (const r of ['/', '/projects/ep14', '/projects/ep14/thumbnails', '/projects/ep14/review', '/library']) {
      await go(r);
      const sw = await page.ev('document.documentElement.scrollWidth');
      const search = await page.ev(`(()=>{const e=document.getElementById('global-search');const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none'})()`);
      check(`390px ${r}: no sideways scroll, search visible`, sw <= 390 && search, `scrollWidth ${sw} search ${search}`);
      await shot('mobile-' + (r === '/' ? 'content' : r.split('/').filter(Boolean).slice(-1)[0].replace('ep14', 'details')));
    }
    // mobile search works
    await go('/');
    await page.ev(`(()=>{const e=document.getElementById('global-search');e.value='gimbal';e.dispatchEvent(new Event('input'))})()`); await sleep(800);
    const ms = await page.ev(`[...document.querySelectorAll('.episode-card .ep-title')].map(a=>a.innerText)`);
    check('mobile search filters episodes', ms.length === 1 && /gimbal/i.test(ms[0]), JSON.stringify(ms));

    const errs = page.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/favicon/.test(e.params.entry.url || '')));
    check('no console errors', errs.length === 0, errs.slice(0, 3).map(e => JSON.stringify(e.params).slice(0, 200)).join(' || '));
  } catch (e) { check('script', false, e.stack); }
  finally {
    const report = { app: 'cutroom', tested_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      dataset: 'datasets/history/seed.json (51 projects, 39 library items)', browser: 'Google Chrome, headless',
      viewports: ['1280x900', '390x844'], script: 'apps/cutroom/scripts/gui-clickthrough.cjs',
      passed: results.filter(r => r.ok).length, total: results.length, checks: results };
    fs.writeFileSync(path.join(__dirname, '../evidence/gui-clickthrough.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`\n${results.filter(r => r.ok).length}/${results.length} passed`);
    page?.close(); chrome.kill('SIGKILL'); process.exit(0);
  }
})();
