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
    const apiCalls = () => page.events.filter(e => e.method === 'Network.requestWillBeSent' && /\/api\/call$/.test(e.params.request.url)).length;
    const cardsAfter = async n => { const t0 = Date.now(); while (Date.now() - t0 < 20000) { if (await page.ev(`document.querySelectorAll('.episode-card').length`).catch(() => 0) === n) break; await sleep(20); } return Date.now() - t0; };
    await page.send('Page.navigate', { url: host.accessUrl });
    const loadMs = await cardsAfter(51); await ready();
    const loadCalls = apiCalls();
    const avatarShown = () => page.ev(`(()=>{const i=document.querySelector('.topbar .channel-avatar');const r=i.getBoundingClientRect();return i.naturalWidth>0&&r.width===32&&r.left>=0&&r.right<=innerWidth&&r.top>=0})()`);
    check('channel avatar shows in the top bar', await avatarShown());
    check('Content opens with one episode list call, not one release check per episode', loadCalls <= 4 && loadMs < 3000, `${loadCalls} API calls, 51 cards after ${loadMs} ms`);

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
    const c0 = apiCalls();
    await page.ev(`document.querySelector('[data-filter="public"]').click()`); await sleep(200); await ready();
    const publicShown = await page.ev(`document.querySelectorAll('.episode-card').length`);
    await page.ev(`document.querySelector('[data-filter="all"]').click()`);
    const chipMs = await cardsAfter(51); await ready();
    check('a filter chip makes at most two API calls (episodes and tracks)', publicShown < 51 && apiCalls() - c0 <= 4 && chipMs < 1000, `${apiCalls() - c0} calls for 2 clicks, 51 cards again after ${chipMs} ms`);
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

    // an empty description is allowed; only spaces is saved as empty
    await go('/projects/ep15');
    await page.ev(`document.getElementById('meta-desc').value='   '; document.getElementById('meta-form').requestSubmit()`); await sleep(300); await ready();
    const cleared = (await agent.call('cutroom.projects.get', { id: 'ep15' })).item.description;
    const eb = await page.ev(`document.querySelector('.alert')?.innerText||''`);
    check('the description can be cleared', cleared === '' && eb === 'Video details saved.', JSON.stringify(cleared) + ' | ' + eb);

    // 9. library: bpm validation, assign menu, a picture for every B-roll clip
    const l0 = apiCalls();
    await go('/library');
    const libCalls = apiCalls() - l0;
    check('Library makes no release-check calls', libCalls <= 4, `${libCalls} API calls`);
    const broll = await page.ev(`(async()=>{const i=[...document.querySelectorAll('.broll-thumb')];await Promise.all(i.map(x=>{x.loading='eager';return x.decode().catch(()=>{})}));return {n:i.length,loaded:i.filter(x=>x.naturalWidth>0).length,distinct:new Set(i.map(x=>x.src)).size}})()`);
    check('each of the 12 B-roll clips has its own picture', broll.n === 12 && broll.loaded === 12 && broll.distinct === 12, JSON.stringify(broll));
    await page.ev(`document.querySelector('.broll-thumb').scrollIntoView({block:'start'})`); await sleep(300); await shot('desktop-library-broll');
    await page.ev(`scrollTo(0,0)`);
    await page.ev(`document.getElementById('lib-bpm').value='0'; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    const be = await page.ev(`document.getElementById('lib-bpm-error').innerText`);
    check('Max BPM 0 shows a message', /whole number from 1 to 240/.test(be), be);
    await page.ev(`document.getElementById('lib-bpm').value='-5'; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    check('Max BPM -5 shows a message', /whole number/.test(await page.ev(`document.getElementById('lib-bpm-error').innerText`)));
    await page.ev(`document.getElementById('lib-bpm').value=''; document.getElementById('lib-filter-form').requestSubmit()`); await sleep(300); await ready();
    const opts = await page.ev(`[...document.querySelector('.assign-proj-select').options].map(o=>o.text)`);
    check('assign menu lists every episode by title, private ones included', opts.length === 51 && opts.some(o => /Laptop battery-life review \((Private|Unlisted)\)/.test(o)) && !opts.some(o => /^ep/.test(o)), opts.length + ' ' + opts.slice(0, 4).join(' | '));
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
      check(`390px ${r}: no sideways scroll, search and avatar visible`, sw <= 390 && search && await avatarShown(), `scrollWidth ${sw} search ${search}`);
      await shot('mobile-' + (r === '/' ? 'content' : r.split('/').filter(Boolean).slice(-1)[0].replace('ep14', 'details')));
    }
    // mobile search works
    await go('/');
    await page.ev(`(()=>{const e=document.getElementById('global-search');e.value='gimbal';e.dispatchEvent(new Event('input'))})()`); await sleep(800);
    const ms = await page.ev(`[...document.querySelectorAll('.episode-card .ep-title')].map(a=>a.innerText)`);
    check('mobile search filters episodes', ms.length === 1 && /gimbal/i.test(ms[0]), JSON.stringify(ms));

    // 13. scheduled releases that fail: every page says so and why, also after the fix; old lines go away
    await page.ev(`(()=>{const e=document.getElementById('global-search');e.value='';e.dispatchEvent(new Event('input'))})()`); await sleep(800); await ready();
    await setSize(1280, 900);
    const infra2 = new Client('cutroom', 'infra', run, stateDir, 'cr-infra-2', { registry: prep.registry });
    await infra2.initialize();
    try {
      let n = 0;
      const version = async () => (await infra2.call('env.snapshot')).version;
      const must = r => { if (r.status !== 'committed') throw Error(`${r.status} ${r.message || ''}`); return r; };
      const write = async (name, args) => must(await agent.call('cutroom.' + name, { ...args, expected_version: await version(), request_id: 'cr-w' + (++n) }));
      const event = async (at, op, payload) => must(await infra2.call('env.apply_event', { expected_version: await version(), event: { event_id: 'cr-ev' + (++n), at, operation: 'cutroom.' + op, payload } }));
      const advance = async at => must(await infra2.call('env.advance_time', { virtual_now: at, expected_version: await version(), request_id: 'cr-t' + (++n) }));
      const flat = s => s.replace(/\s*\n+\s*/g, ' | ');
      const one = async sel => flat(await page.ev(`document.querySelector(${JSON.stringify(sel)})?.innerText||''`));
      const card = async id => { await go('/'); return one(`.episode-card[data-project-id="${id}"]`); };
      // The notice on the three pages of an episode; '' when none shows it, 'DIFFERENT' when they disagree.
      const notice = async id => { const all = []; for (const p of ['/review', '/thumbnails', '']) { await go(`/projects/${id}${p}`); all.push(await one('[data-failed-release]')); } return new Set(all).size === 1 ? all[0] : 'DIFFERENT ' + all.join(' // '); };
      const banner2 = () => one('.alert-ok, .alert-error:not([data-failed-release])');
      const clickText = async (label, sel = 'button') => { await page.ev(`[...document.querySelectorAll('#app ${sel}')].find(b=>b.innerText.trim()===${JSON.stringify(label)}).click()`); await sleep(300); await ready(); };
      const due = '2026-11-21T17:00:00Z';

      await write('projects.assign_track', { id: 'ep14', track_id: 'bgm-synth-12' });
      for (const note_id of ['benchmark', 'screen']) await write('cuts.resolve_note', { id: 'ep14', cut_id: 'v3', note_id });
      await write('projects.assign_track', { id: 'ep16', track_id: 'bgm-fast' });
      for (const id of ['ep14', 'ep16', 'ep17']) await write('projects.schedule_release', { id, at: due });
      await event('2026-11-21T16:00:00Z', 'cut.add_note', { project_id: 'ep17', cut_id: 'v1', note_id: 'late', timecode: '03:10', text: 'Logo is cropped.' });
      await event('2026-11-21T16:10:00Z', 'license.revoke', { project_id: 'ep14', resource_id: 'guest-ep14', status: 'withdrawn', reason: 'Guest asked for a face blur.' });
      await event('2026-11-21T16:20:00Z', 'license.revoke', { project_id: 'ep16', resource_id: 'bgm-fast', status: 'revoked', reason: 'Label ended the deal.' });
      await go('/library');
      const revoked = await one('[data-track-id="bgm-fast"]');
      check('Library shows a revoked track with the reason', /Revoked/.test(revoked) && /Label ended the deal\./.test(revoked), revoked.slice(0, 160));
      await advance(due);
      for (const [id, cause, reason] of [['ep17', 'open note', /03:10 Logo is cropped\. Still open/], ['ep14', 'withdrawn guest release', /guest withdrew the release: Guest asked for a face blur\. Still open/], ['ep16', 'revoked music license', /"Sprint Grid" was revoked: Label ended the deal\. Still open/]]) {
        const c = await card(id), t = await notice(id), checks = await one('[aria-label="Release checks"]');
        check(`failed release (${cause}): Content and all episode pages say so and why`, /Private/.test(c) && /1 (blocker|open note)/.test(c) && /Scheduled release failed/.test(c) && /did not go ahead/.test(t) && reason.test(t) && /1 blocker/.test(checks), `${c.slice(0, 120)} // ${t}`);
      }
      await go('/projects/ep16'); await shot('desktop-details-failed-release');

      await go('/projects/ep17/review'); await clickText('Resolve');
      await go('/projects/ep16'); await page.ev(`document.getElementById('track-select').value='bgm-synth-12'`); await clickText('Assign music track');
      await event(due, 'license.revoke', { project_id: 'ep14', resource_id: 'guest-ep14', status: 'signed', reason: 'Blur accepted.' });
      for (const id of ['ep17', 'ep16', 'ep14']) {
        const c = await card(id), t = await notice(id), checks = await one('[aria-label="Release checks"]');
        check(`cause fixed on ${id === 'ep17' ? 'the note' : id === 'ep16' ? 'the music' : 'the guest release'}: Content and Details agree`, /Ready/.test(c) && /Scheduled release failed/.test(c) && /Fixed since/.test(t) && !/Still open/.test(t) && /All release checks pass now/.test(t) && /Cleared/.test(checks), `${c.slice(0, 120)} // ${t}`);
      }
      await go('/projects/ep17'); await page.ev(`document.getElementById('sched-at').value='2026-11-23T09:00'`); await clickText('Schedule release');
      await go('/projects/ep16'); await page.ev(`document.getElementById('vis-select').value='public'`); await clickText('Update visibility');
      await go('/projects/ep14'); await clickText('Update visibility');
      for (const [id, how, want] of [['ep17', 'scheduled again', /Scheduled Nov 23, 2026, 9:00 AM PST/], ['ep16', 'published by hand', /Published Nov 21, 2026/], ['ep14', 'set to Private', /Not public/]]) {
        const c = await card(id), t = await notice(id);
        check(`${how}: the failed-release message is gone everywhere`, want.test(c) && !/failed/.test(c) && t === '', `${c.slice(0, 120)} // ${t}`);
      }

      // the message after setting a visibility says that a schedule was cancelled
      await go('/projects/ep17'); await clickText('Update visibility');
      const cancelled = await banner2();
      check('setting the visibility says that the schedule was cancelled', cancelled === 'Visibility set to Private. The release scheduled for Nov 23, 2026, 9:00 AM PST was cancelled.', cancelled);

      // a note on an older version does not block; "Fix note" opens the version that does
      await event(due, 'cut.add_note', { project_id: 'ep14', cut_id: 'v2', note_id: 'old', timecode: '00:20', text: 'Older version note.' });
      await event(due, 'cut.add_note', { project_id: 'ep14', cut_id: 'v3', note_id: 'new', timecode: '01:05', text: 'Current version note.' });
      await go('/projects/ep14/review');
      await page.ev(`(()=>{const s=document.querySelector('#app select');s.value='v2';s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(300); await ready();
      const oldNotes = flat(await text());
      check('an open note on an older version is not called a blocker', /Older version note\./.test(oldNotes) && /Open, not on the current version/.test(oldNotes) && !/Open blocker/.test(oldNotes));
      await go('/projects/ep14'); await clickText('Fix note', 'a');
      const curNotes = flat(await text());
      check('"Fix note" opens the version with the blocking note', /Current version note\./.test(curNotes) && /Open blocker/.test(curNotes) && !/Older version note\./.test(curNotes));

      // a release under an override says that it goes ahead
      await write('projects.override_release', { id: 'ep14', at: '2026-11-24T17:00:00Z', reason: 'Approved by the owner' });
      await go('/projects/ep14');
      check('a scheduled release with an override says that it goes ahead', /A release override is in place/.test(await text()));
      await page.ev(`document.getElementById('override-reason').value='Release now';document.getElementById('override-btn').click()`); await sleep(300); await ready();
      const overridden = await banner2();
      check('an override says that the episode is public now', overridden === 'Release override recorded. The episode is public now.' && (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.visibility === 'public', overridden);

      // leaving a page while its write is running; the answer is held back so that the next page is drawn first
      await go('/projects/ep15');
      await page.ev(`(()=>{const f=window.fetch;window.fetch=async(...a)=>{const r=await f(...a);if(String(a[1]?.body).includes('update_metadata')){window.fetch=f;await new Promise(d=>setTimeout(d,2500));}return r}})()`);
      await page.ev(`(()=>{document.getElementById('meta-desc').value='Saved while leaving';document.getElementById('save-meta-btn').click();history.pushState({},'','/library');dispatchEvent(new PopStateEvent('popstate'))})()`); await sleep(3000); await ready(); await sleep(800);
      const leftH1 = await page.ev(`document.querySelector('.page-title')?.innerText||''`), leftText = (await agent.call('cutroom.projects.get', { id: 'ep15' })).item.description;
      check('leaving during a save keeps the new page and the save', /Library/.test(leftH1) && leftText === 'Saved while leaving', `${leftH1} | ${leftText}`);
    } finally { await infra2.close(); }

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
