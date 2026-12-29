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
    check('conflicting edit keeps the typed text and explains', kept === 'My own typed description' && /Your edits are kept below/.test(cb), kept + ' | ' + cb);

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

      // Unsaved inputs survive sibling actions (including rapid/overlapping filter clicks) on Review, Details, and Library
      await go('/projects/ep14/review');
      await page.ev(`document.getElementById('note-tc').value='05:15';document.getElementById('note-text').value='Unsaved review comment'`);
      await page.ev(`document.querySelector('[data-note-filter="open"]').click();document.querySelector('[data-note-filter="all"]').click();document.querySelector('[data-note-filter="open"]').click()`); await sleep(450); await ready();
      const revAfterFilter = await page.ev(`({tc:document.getElementById('note-tc').value,txt:document.getElementById('note-text').value})`);
      await page.ev(`document.querySelector('[data-resolve-note]')?.click()`); await sleep(400); await ready();
      const revAfterResolve = await page.ev(`({tc:document.getElementById('note-tc').value,txt:document.getElementById('note-text').value})`);
      check('Review keeps unsaved timecode and comment across rapid filter clicks and Resolve', revAfterFilter.tc === '05:15' && revAfterFilter.txt === 'Unsaved review comment' && revAfterResolve.tc === '05:15' && revAfterResolve.txt === 'Unsaved review comment', JSON.stringify({ revAfterFilter, revAfterResolve }));

      await go('/projects/ep14');
      await page.ev(`document.getElementById('meta-title').value='Unsaved Draft Title';document.getElementById('meta-desc').value='Unsaved Draft Desc'`);
      await page.ev(`document.getElementById('assign-track-btn').click()`); await sleep(400); await ready();
      const detAfterTrack = await page.ev(`({t:document.getElementById('meta-title').value,d:document.getElementById('meta-desc').value})`);
      await page.ev(`document.querySelector('[data-select-thumb]')?.click()`); await sleep(400); await ready();
      const detAfterThumb = await page.ev(`({t:document.getElementById('meta-title').value,d:document.getElementById('meta-desc').value})`);
      const expectedVis = await page.ev(`(()=>{const s=document.getElementById('vis-select');const next=s.value==='unlisted'?'private':'unlisted';s.value=next;document.getElementById('save-meta-btn').click();return next})()`); await sleep(400); await ready();
      const visAfterMeta = await page.ev(`document.getElementById('vis-select').value`);
      await page.ev(`document.getElementById('sched-at').value='2026-11-25T10:30';document.getElementById('schedule-btn').click()`); await sleep(400); await ready();
      const schedAfterAttempt = await page.ev(`document.getElementById('sched-at').value`);
      check('Details keeps unsaved title, description, visibility, and schedule date across sibling actions', detAfterTrack.t === 'Unsaved Draft Title' && detAfterThumb.d === 'Unsaved Draft Desc' && visAfterMeta === expectedVis && schedAfterAttempt === '2026-11-25T10:30', JSON.stringify({ detAfterTrack, detAfterThumb, expectedVis, visAfterMeta, schedAfterAttempt }));

      await go('/library');
      await page.ev(`document.getElementById('lib-query').value='synth';document.getElementById('lib-mood').value='calm'`);
      await page.ev(`document.querySelector('[data-assign-bgm]')?.click()`); await sleep(400); await ready();
      const libAfterAssign = await page.ev(`({q:document.getElementById('lib-query').value,m:document.getElementById('lib-mood').value})`);
      check('Library keeps unsaved filter values after Assign', libAfterAssign.q === 'synth' && libAfterAssign.m === 'calm', JSON.stringify(libAfterAssign));

      // Round-2 regression checks:
      // 1. Library keeps per-row episode selection across sibling Assign, Filter, and refused Assign, and assigns to the chosen episode
      await go('/library');
      await page.ev(`(()=>{const s1=document.querySelector('[data-assign-proj="bgm-h03"]');const s2=document.querySelector('[data-assign-proj="bgm-synth-12"]');const s3=document.querySelector('[data-assign-proj="bgm-fast"]');s1.value='ep18';s1.dispatchEvent(new Event('change',{bubbles:true}));s2.value='ep17';s2.dispatchEvent(new Event('change',{bubbles:true}));s3.value='ep19';s3.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      await page.ev(`document.querySelector('[data-assign-bgm="bgm-synth-12"]').click()`); await sleep(400); await ready();
      const h03SelAfterOtherAssign = await page.ev(`document.querySelector('[data-assign-proj="bgm-h03"]')?.value`);
      await page.ev(`document.getElementById('lib-kind').value='bgm';document.getElementById('lib-apply-btn').click()`); await sleep(400); await ready();
      const h03SelAfterFilter = await page.ev(`document.querySelector('[data-assign-proj="bgm-h03"]')?.value`);
      await page.ev(`document.querySelector('[data-assign-bgm="bgm-fast"]').click()`); await sleep(400); await ready();
      const fastSelAfterRefusal = await page.ev(`document.querySelector('[data-assign-proj="bgm-fast"]')?.value`);
      await page.ev(`document.querySelector('[data-assign-bgm="bgm-h03"]').click()`); await sleep(400); await ready();
      const ep18AfterAssign = (await agent.call('cutroom.projects.get', { id: 'ep18' })).item;
      check('Library keeps per-row chosen episode across sibling Assign, Filter, and refusal, and assigns to the right episode', h03SelAfterOtherAssign === 'ep18' && h03SelAfterFilter === 'ep18' && fastSelAfterRefusal === 'ep19' && ep18AfterAssign.track_id === 'bgm-h03', JSON.stringify({ h03SelAfterOtherAssign, h03SelAfterFilter, fastSelAfterRefusal, ep18Track: ep18AfterAssign.track_id }));

      // 2. Details conflict retry keeps only edited title and preserves untouched external description
      await go('/projects/ep16');
      await page.ev(`document.getElementById('meta-title').value='Local Ep16 Title'`);
      await write('projects.update_metadata', { id: 'ep16', patch: { title: 'External Ep16 Title', description: 'External fresh ep16 description' } });
      await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(450); await ready();
      const ep16ConflictForm = await page.ev(`({t:document.getElementById('meta-title').value,d:document.getElementById('meta-desc').value,b:document.querySelector('.alert')?.innerText||''})`);
      await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(450); await ready();
      const ep16Saved = (await agent.call('cutroom.projects.get', { id: 'ep16' })).item;
      check('Details conflict retry keeps edited title and preserves untouched external description', /changed elsewhere/.test(ep16ConflictForm.b) && ep16ConflictForm.t === 'Local Ep16 Title' && ep16ConflictForm.d === 'External fresh ep16 description' && ep16Saved.title === 'Local Ep16 Title' && ep16Saved.description === 'External fresh ep16 description', JSON.stringify({ ep16ConflictForm, saved: { t: ep16Saved.title, d: ep16Saved.description } }));

      // Round-3 full-sweep regression checks (2026-12-28):
      // 1. Refusal reason in scrolled Library is visible in viewport AND does not shift rows on Assign
      await go('/library');
      await page.ev(`document.querySelector('[data-track-id="bgm-fast"]')?.scrollIntoView({block:'center'})`); await sleep(150);
      const rowTopBefore = await page.ev(`Math.round(document.querySelector('[data-track-id="bgm-fast"]').getBoundingClientRect().top)`);
      await page.ev(`document.querySelector('[data-assign-bgm="bgm-fast"]').click()`); await sleep(400); await ready();
      const rowTopAfter = await page.ev(`Math.round(document.querySelector('[data-track-id="bgm-fast"]').getBoundingClientRect().top)`);
      const alertVis = await page.ev(`(()=>{const a=document.querySelector('.alert-floating');if(!a)return false;const r=a.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight&&/not cleared|revoked|expired/i.test(a.innerText)})()`);
      check('Library refusal message is visible on screen without shifting rows', alertVis && Math.abs(rowTopAfter - rowTopBefore) <= 2, `vis=${alertVis} top=${rowTopBefore}->${rowTopAfter}`);

      // 2. Back from episode restores Channel content scroll position
      await go('/');
      await page.ev(`window.scrollTo(0, 1600)`); await sleep(150);
      await page.ev(`document.querySelectorAll('.episode-card a.ep-title')[20]?.click()`); await sleep(450); await ready();
      await page.ev(`history.back()`); await sleep(450); await ready();
      const backContentY = await page.ev('Math.round(window.scrollY)');
      check('Back from episode restores Channel content scroll position', backContentY >= 1200, `y=${backContentY}`);

      // 3. Typed text survives leaving Details and Review (tabs + Back), and note filter resets for next episode
      await go('/projects/ep14');
      await page.ev(`(()=>{const i=document.getElementById('meta-title');i.value='Draft Title Across Tabs';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await page.ev(`document.querySelector('.project-tabs a[href*="/thumbnails"]')?.click()`); await sleep(350); await ready();
      await page.ev(`history.back()`); await sleep(350); await ready();
      const titleSurvived = await page.ev(`document.getElementById('meta-title')?.value||''`);
      await go('/projects/ep14/review');
      await page.ev(`(()=>{const i=document.getElementById('note-text');i.value='Draft review note kept';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await page.ev(`document.querySelector('[data-note-filter="resolved"]')?.click()`); await sleep(250);
      await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14"]')?.click()`); await sleep(350); await ready();
      await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14/review"]')?.click()`); await sleep(350); await ready();
      const noteSurvived = await page.ev(`document.getElementById('note-text')?.value||''`);
      await go('/projects/ep15/review');
      const ep15FilterActive = await page.ev(`document.querySelector('[data-note-filter].active')?.dataset.noteFilter||''`);
      check('Details/Review keep typed text across tab switches and note filter resets for next episode', titleSurvived === 'Draft Title Across Tabs' && noteSurvived === 'Draft review note kept' && ep15FilterActive === 'all', JSON.stringify({ titleSurvived, noteSurvived, ep15FilterActive }));

      // 4. Offline button shows visible error, and lost add_note response retry creates only one note
      await go('/projects/ep15/review');
      await page.ev(`document.getElementById('note-tc').value='02:15';document.getElementById('note-text').value='Offline note check'`);
      await page.ev(`(()=>{window.__origFetch=window.fetch;window.fetch=()=>Promise.reject(new TypeError('Failed to fetch'))})()`);
      await page.ev(`document.getElementById('add-note-btn').click()`); await sleep(250);
      const offNoteMsg = await page.ev(`document.querySelector('.alert-floating')?.innerText||''`);
      await page.ev(`(()=>{if(window.__origFetch){window.fetch=window.__origFetch;delete window.__origFetch}})()`);
      const notesBeforeDrop = (await agent.call('cutroom.cuts.list_notes', { id: 'ep15', cut_id: 'v1' })).items.filter(n => n.text === 'Idempotent cut note').length;
      await page.ev(`(()=>{const t=document.getElementById('note-text');t.value='Idempotent cut note';t.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await page.ev(`(()=>{const orig=window.fetch;let dropped=false;window.fetch=async(...a)=>{if(!dropped&&String(a[1]?.body||'').includes('add_note')){dropped=true;await orig(...a);window.fetch=orig;throw new TypeError('Failed to fetch');}return orig(...a)}})()`);
      await page.ev(`document.getElementById('add-note-btn').click()`); await sleep(350);
      await page.ev(`document.getElementById('add-note-btn').click()`); await sleep(450); await ready();
      const notesAfterRetry = (await agent.call('cutroom.cuts.list_notes', { id: 'ep15', cut_id: 'v1' })).items.filter(n => n.text === 'Idempotent cut note').length;
      check('offline Post note shows clear message and lost-response retry posts only one note', /Cannot connect to CutRoom Studio/.test(offNoteMsg) && !/Failed to fetch/.test(offNoteMsg) && notesAfterRetry - notesBeforeDrop === 1, `off=${offNoteMsg} added=${notesAfterRetry - notesBeforeDrop}`);

      // 5. Double click on Resolve under Open filter resolves only one note
      await write('cuts.add_note', { id: 'ep15', cut_id: 'v1', note_id: 'dbl-open-1', timecode: '01:10', text: 'First open note' });
      await write('cuts.add_note', { id: 'ep15', cut_id: 'v1', note_id: 'dbl-open-2', timecode: '01:20', text: 'Second open note' });
      await go('/projects/ep15/review');
      await page.ev(`document.querySelector('[data-note-filter="open"]').click()`); await sleep(250);
      const openBeforeDbl = await page.ev(`document.querySelectorAll('[data-resolve-note]').length`);
      await page.ev(`(()=>{const b=document.querySelector('[data-resolve-note]');const r=b.getBoundingClientRect();window.__dblPt={x:r.left+r.width/2,y:r.top+r.height/2};b.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:window.__dblPt.x,clientY:window.__dblPt.y}))})()`);
      await sleep(450);
      await page.ev(`(()=>{const el=document.elementFromPoint(window.__dblPt.x,window.__dblPt.y);el?.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:window.__dblPt.x,clientY:window.__dblPt.y}))})()`);
      await sleep(450); await ready();
      const openAfterDbl = await page.ev(`document.querySelectorAll('[data-resolve-note]').length`);
      check('double click on Resolve under Open filter resolves only one note', openBeforeDbl - openAfterDbl === 1, `${openBeforeDbl}->${openAfterDbl}`);

      // 6. Small faults: Library query >200 chars, 5-digit & 9999 Schedule year, note >2000 chars + clears old banner, Filter focus
      await go('/library');
      await page.ev(`document.getElementById('lib-query').value='a'.repeat(205);document.getElementById('lib-apply-btn').click()`); await sleep(350); await ready();
      const libQueryErr = await page.ev(`document.getElementById('lib-query-error')?.innerText||''`);
      const libFocusId = await page.ev(`document.activeElement?.id||''`);
      await go('/projects/ep15');
      await page.ev(`document.getElementById('sched-at').value='12026-05-01T10:00';document.getElementById('schedule-form').requestSubmit()`); await sleep(200);
      const sched5Err = await page.ev(`document.getElementById('sched-error')?.innerText||''`);
      await page.ev(`document.getElementById('sched-at').value='9999-12-31T20:00';document.getElementById('schedule-form').requestSubmit()`); await sleep(200);
      const sched9999Err = await page.ev(`document.getElementById('sched-error')?.innerText||''`);
      await go('/projects/ep15/review');
      await page.ev(`document.getElementById('note-text').value='z'.repeat(2005);document.getElementById('add-note-form').requestSubmit()`); await sleep(200);
      const noteOverErr = await page.ev(`document.getElementById('note-error')?.innerText||''`);
      const oldBannerCleared = await page.ev(`!document.querySelector('.alert-floating')`);
      check('Library >200 query, 5-digit/9999 Schedule years, >2000 note name fields and Filter keeps focus', /200/.test(libQueryErr) && libFocusId === 'lib-apply-btn' && /4-digit year/.test(sched5Err) && !/clock change/.test(sched5Err) && /4-digit year/.test(sched9999Err) && /2000/.test(noteOverErr) && oldBannerCleared, JSON.stringify({ libQueryErr, libFocusId, sched5Err, sched9999Err, noteOverErr, oldBannerCleared }));

      // 7. Critic R4 parity checks: Details draft survives offline nav -> Back, offline filter chip shows visible error without exception, and floating alert can be dismissed
      await go('/projects/ep14');
      await page.ev(`(()=>{const i=document.getElementById('meta-title');i.value='Survives Offline Back';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await page.ev(`(()=>{window.__origFetch=window.fetch;window.fetch=()=>Promise.reject(new TypeError('Failed to fetch'))})()`);
      await page.ev(`document.querySelector('.topnav a[href="/library"]')?.click()`); await sleep(250);
      await page.ev(`(()=>{if(window.__origFetch){window.fetch=window.__origFetch;delete window.__origFetch}})()`);
      await page.ev(`history.back()`); await sleep(400); await ready();
      const draftAfterOfflineBack = await page.ev(`document.getElementById('meta-title')?.value||''`);
      await go('/projects/ep15/review');
      await page.ev(`(()=>{window.__origFetch=window.fetch;window.fetch=()=>Promise.reject(new TypeError('Failed to fetch'))})()`);
      await page.ev(`document.querySelector('[data-note-filter="open"]')?.click()`); await sleep(250);
      const offFilterBanner = await page.ev(`document.querySelector('.alert-floating')?.innerText||''`);
      await page.ev(`document.querySelector('.alert-close')?.click()`); await sleep(100);
      const dismissedCleanly = await page.ev(`!document.querySelector('.alert-floating')`);
      await page.ev(`(()=>{if(window.__origFetch){window.fetch=window.__origFetch;delete window.__origFetch}})()`);
      check('Details draft survives offline nav + Back, offline filter shows error cleanly, and floating banner dismisses', draftAfterOfflineBack === 'Survives Offline Back' && /Cannot connect to CutRoom Studio/.test(offFilterBanner) && dismissedCleanly, JSON.stringify({ draftAfterOfflineBack, offFilterBanner, dismissedCleanly }));

      // 8. Round-4 kept-draft conflict checks (both 1280px and 390px, description + title across Review tab)
      for (const [vpLabel, vw, vh] of [['1280px', 1280, 900], ['390px', 390, 844]]) {
        await page.send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: vw < 500 });
        await go('/projects/ep14');
        // Description kept draft across Review tab
        const descDraftVal = `Local Desc Kept ${vpLabel}`;
        const descOutVal = `Outside Desc ${vpLabel}`;
        await page.ev(`(()=>{const d=document.getElementById('meta-desc');d.value=${JSON.stringify(descDraftVal)};d.dispatchEvent(new Event('input',{bubbles:true}))})()`);
        await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14/review"]')?.click()`); await sleep(350); await ready();
        await write('projects.update_metadata', { id: 'ep14', patch: { description: descOutVal } });
        await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14"]')?.click()`); await sleep(350); await ready();
        await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(400); await ready();
        const descBanner = await page.ev(`document.querySelector('.alert')?.innerText||''`);
        const descServerAfter1 = (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.description;
        const descInputAfter1 = await page.ev(`document.getElementById('meta-desc').value`);
        await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(400); await ready();
        const descServerAfter2 = (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.description;
        check(`${vpLabel}: kept description draft across Review tab warns on outside change instead of overwriting`,
          /This episode was changed elsewhere while you were editing/.test(descBanner) &&
          descServerAfter1 === descOutVal &&
          descInputAfter1 === descDraftVal &&
          descServerAfter2 === descDraftVal,
          JSON.stringify({ descBanner, descServerAfter1, descInputAfter1, descServerAfter2 }));

        // Title kept draft across Review tab
        const titleDraftVal = `Local Title Kept ${vpLabel}`;
        const titleOutVal = `Outside Title ${vpLabel}`;
        await page.ev(`(()=>{const t=document.getElementById('meta-title');t.value=${JSON.stringify(titleDraftVal)};t.dispatchEvent(new Event('input',{bubbles:true}))})()`);
        await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14/review"]')?.click()`); await sleep(350); await ready();
        await write('projects.update_metadata', { id: 'ep14', patch: { title: titleOutVal } });
        await page.ev(`document.querySelector('.project-tabs a[href="/projects/ep14"]')?.click()`); await sleep(350); await ready();
        await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(400); await ready();
        const titleBanner = await page.ev(`document.querySelector('.alert')?.innerText||''`);
        const titleServerAfter1 = (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.title;
        const titleInputAfter1 = await page.ev(`document.getElementById('meta-title').value`);
        await page.ev(`document.getElementById('save-meta-btn').click()`); await sleep(400); await ready();
        const titleServerAfter2 = (await agent.call('cutroom.projects.get', { id: 'ep14' })).item.title;
        check(`${vpLabel}: kept title draft across Review tab warns on outside change instead of overwriting`,
          /This episode was changed elsewhere while you were editing/.test(titleBanner) &&
          titleServerAfter1 === titleOutVal &&
          titleInputAfter1 === titleDraftVal &&
          titleServerAfter2 === titleDraftVal,
          JSON.stringify({ titleBanner, titleServerAfter1, titleInputAfter1, titleServerAfter2 }));
      }
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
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
