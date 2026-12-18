'use strict';
// Headless-Chrome click-through of ReelPulse Creator Studio against the full history seed
// (datasets/history). It drives the real Web Host, checks each reviewed behaviour, and writes
// evidence/gui-clickthrough.json and the screenshots in evidence/screenshots/.
// Run from the repository root: node apps/reelpulse/scripts/gui-clickthrough.cjs
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const REPO = path.resolve(__dirname, '../../..');
const APP = path.join(REPO, 'apps/reelpulse'), RT = path.join(REPO, 'runtime');
const OUT = process.argv[2] || path.join(APP, 'evidence/screenshots');
fs.mkdirSync(OUT, { recursive: true });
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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-gui-')), run = 'rp-click';
  const infra = new Client('reelpulse', 'infra', run, stateDir, 'rp-infra', { registry: prep.registry });
  await infra.initialize();
  const s0 = await infra.call('env.snapshot');
  await infra.call('env.reset', { expected_version: s0.version, profile: 'sandbox' });
  const s1 = await infra.call('env.snapshot');
  const lr = await infra.call('env.load_seed', { ...loadSeedArgs(), expected_version: s1.version, policies, request_id: 'rp-load' });
  check('history seed loads', lr.status === 'ready', lr.status + ' ' + (lr.message || ''));
  await infra.close();
  const host = await start({ app: 'reelpulse', registry: prep.registry, stateDir, run, profile: 'sandbox' });
  const agent = new Client('reelpulse', 'agent', run, stateDir, 'rp-agent', { registry: prep.registry });
  await agent.initialize();
  let agentSeq = 0;
  const agentWrite = async (name, args) => {
    const v = (await agent.call('reelpulse.posts.list', {})).version;
    return agent.call(name, { ...args, expected_version: v, request_id: 'agent-' + (++agentSeq) });
  };
  const posts = async () => (await agent.call('reelpulse.posts.list', {})).items;

  const port = 9800 + Math.floor(Math.random() * 300);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-chrome-'));
  const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
  let page;
  try {
    let t; for (let i = 0; i < 50; i++) { try { t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
    page = await cdp(t.find(x => x.type === 'page').webSocketDebuggerUrl);
    await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable'); await page.send('Network.enable');
    const setSize = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    const hook = `(()=>{if(window.__inflight!==undefined)return;window.__inflight=0;const f=window.fetch;window.fetch=async(...a)=>{window.__inflight++;try{return await f(...a)}finally{window.__inflight--}}})()`;
    const ready = async () => { let quiet = 0; for (let i = 0; i < 150 && quiet < 4; i++) { await sleep(100); const ok = await page.ev(`(${hook}, window.__inflight===0 && document.querySelector('#rp-main') && document.querySelector('#rp-main').children.length>0)`); quiet = ok ? quiet + 1 : 0; } await sleep(150); };
    // In-app navigation: click a link the way a user does (the app re-reads data on navigation).
    const clickNav = async p => { await page.ev(`[...document.querySelectorAll('.rp-header a, .rp-mobile-header a')].find(a=>a.getAttribute('href')===${JSON.stringify(p)} && a.offsetParent!==null).click()`); await sleep(200); await ready(); };
    const load = async p => { await page.send('Page.navigate', { url: host.url + p }); await sleep(300); await ready(); };
    const shot = async name => { const r = await page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    const text = () => page.ev(`document.querySelector('#rp-main').innerText`);
    const status = () => page.ev(`document.getElementById('rp-status')?.innerText||''`);
    const dialogErr = () => page.ev(`document.querySelector('dialog .form-error')?.innerText||''`);
    const submitDialog = async () => { await page.ev(`document.querySelector('dialog form').requestSubmit()`); await sleep(300); await ready(); };

    await setSize(1280, 900);
    await page.send('Page.navigate', { url: host.accessUrl }); await sleep(500); await ready();

    // 2. profile grid: published only, square picture tiles without titles, reachable by keyboard
    const all = await posts();
    const pubCount = all.filter(p => p.status === 'published').length;
    await page.ev(`window.__titles=${JSON.stringify(Object.fromEntries(all.map(p => [p.id, p.title])))}`);
    const grid = await page.ev(`(()=>{const t=[...document.querySelectorAll('#rp-main .ig-grid .ig-tile')];return {n:t.length,links:t.every(a=>a.tagName==='A'&&a.href),square:t.every(a=>{const r=a.getBoundingClientRect();return Math.abs(r.width-r.height)<2}),titled:t.filter(a=>{const p=window.__titles[a.dataset.postId];return p&&a.innerText.includes(p)}).length,ids:t.map(a=>a.dataset.postId)}})()`);
    const pubIds = new Set(all.filter(p => p.status === 'published').map(p => p.id));
    check('profile grid shows only published posts', grid.n === pubCount && grid.ids.every(id => pubIds.has(id)), `${grid.n} tiles, ${pubCount} published`);
    check('profile tiles are square links with no title text', grid.links && grid.square && grid.titled === 0, JSON.stringify({ links: grid.links, square: grid.square, withTitle: grid.titled }));
    const headerCount = await page.ev(`document.querySelector('.profile-stats strong').innerText`);
    check('profile header counts published posts', headerCount === String(pubCount), headerCount);
    await page.ev(`document.querySelector('.ig-tile').focus()`);
    check('first tile takes keyboard focus', await page.ev(`document.activeElement.classList.contains('ig-tile')`));
    await shot('desktop-profile-grid');

    // 9. search: tags with and without #, counts unaffected, survives reload, other pages filtered by it only
    for (const q of ['#frenchpress', 'frenchpress']) {
      await page.ev(`(()=>{const i=document.querySelector('.rp-search');i.value=${JSON.stringify(q)};i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()`); await sleep(300); await ready();
      const n = await page.ev(`document.querySelectorAll('#rp-main .ig-tile').length`);
      check(`search "${q}" finds the tagged post`, n === 1, `${n} tiles`);
    }
    check('search keeps the header post count', (await page.ev(`document.querySelector('.profile-stats strong').innerText`)) === String(pubCount));
    await load('/?q=frenchpress');
    check('search survives a reload', (await page.ev(`document.querySelector('.rp-search').value`)) === 'frenchpress' && (await page.ev(`document.querySelectorAll('#rp-main .ig-tile').length`)) === 1);
    await page.ev(`[...document.querySelectorAll('.rp-search-wrap button')].find(b=>b.innerText==='Clear').click()`); await sleep(300); await ready();
    check('clearing search shows all published posts again', (await page.ev(`document.querySelectorAll('#rp-main .ig-tile').length`)) === pubCount);

    // 8. navigation re-reads: an assistant draft shows in the Planner after clicking Planner
    const cr = await agentWrite('reelpulse.posts.create_draft', { title: 'Assistant draft: kettle temperatures', format: 'reel', topic_angle: 'Brew method basics', caption: '', tags: ['#kettle'], paid_partnership: false });
    await clickNav('/planner');
    check('Planner shows a draft created over MCP after clicking Planner', cr.status === 'committed' && /Assistant draft: kettle temperatures/.test(await text()), cr.status);
    await shot('desktop-planner');

    // 10. labels, not codes
    const badgeCheck = async where => {
      const bad = await page.ev(`[...document.querySelectorAll('#rp-main .badge, #rp-main option, #rp-main td')].map(e=>e.innerText.trim()).filter(t=>/^(draft|scheduled|published|public|subscribers|close[ _]friends|reel|carousel|close friends only|public allowed|subscribers only|none)$/.test(t) || /\\(draft\\)|\\(scheduled\\)|Badge:/.test(t))`);
      check(`no raw codes on ${where}`, bad.length === 0, bad.slice(0, 5).join(' | '));
    };
    await badgeCheck('Planner');
    for (const p of ['/sponsors', '/insights', '/circles']) { await clickNav(p); await badgeCheck(p); await shot('desktop-' + p.slice(1)); }
    check('Circles has no "Badge:" line', !/Badge:/.test(await text()));

    // 6. hashtag check in the create form
    await page.ev(`[...document.querySelectorAll('.rp-header button')].find(b=>b.innerText.includes('Create')).click()`); await sleep(300);
    await page.ev(`(()=>{const d=document.querySelector('dialog');const i=d.querySelectorAll('input');i[0].value='Cold brew ratios';i[i.length-2].value='cold-brew, café';})()`);
    await submitDialog();
    const te = await dialogErr();
    check('bad hashtags get a plain message, not schema text', /not allowed: #cold-brew, #café/.test(te) && !/inputSchema|Arguments/.test(te), te);

    // 7. stale version: an outside change before submit, then a normal create succeeds
    await agentWrite('reelpulse.comments.hide', { post_id: 'post-h-2025-01a-brew', comment_id: (all.find(p => p.id === 'post-h-2025-01a-brew').comments.find(c => !c.hidden && c.author_role !== 'creator')).id });
    const before = (await posts()).length;
    await page.ev(`(()=>{const d=document.querySelector('dialog');const i=d.querySelectorAll('input');i[i.length-2].value='#cold_brew, #cafe';const b=d.querySelector('button[type=submit]');d.querySelector('form').requestSubmit();d.querySelector('form').requestSubmit();})()`);
    await sleep(500); await ready();
    const after = await posts();
    check('create works after an outside change, and a double submit creates one draft', after.length === before + 1 && !(await page.ev(`!!document.querySelector('dialog')`)), `${before} -> ${after.length}`);
    check('create confirmation stays visible', /Draft "Cold brew ratios" created/.test(await status()), await status());

    // 5. schedule: date and time picker in Pacific Time, a past time is refused in plain words
    const newId = after.find(p => p.title === 'Cold brew ratios').id;
    await load('/posts/' + encodeURIComponent(newId));
    await page.ev(`[...document.querySelectorAll('.post-actions-bar button')].find(b=>b.innerText==='Schedule').click()`); await sleep(300);
    check('schedule uses a date and time picker', (await page.ev(`document.querySelector('dialog input').type`)) === 'datetime-local');
    await page.ev(`document.querySelector('dialog input').value='2025-01-01T10:00'`); await submitDialog();
    check('a past time says it must be in the future', (await dialogErr()) === 'The scheduled time must be in the future.', await dialogErr());
    await page.ev(`document.querySelector('dialog input').value='2026-11-28T09:30'`); await submitDialog();
    const sched = (await agent.call('reelpulse.posts.get', { id: newId })).item;
    check('Pacific Time 9:30 AM is stored as 17:30 UTC', sched.scheduled_at === '2026-11-28T17:30:00Z', sched.scheduled_at);
    check('schedule confirmation stays visible', /Scheduled for Nov 28, 2026, 9:30 AM PT/.test(await status()), await status());

    // 4. unpublish asks first
    await page.ev(`[...document.querySelectorAll('.post-actions-bar button')].find(b=>b.innerText==='Unpublish').click()`); await sleep(300);
    const confirmText = await page.ev(`document.querySelector('dialog')?.innerText||''`);
    check('Unpublish asks for confirmation first', /Unpublish "Cold brew ratios"\?/.test(confirmText) && (await agent.call('reelpulse.posts.get', { id: newId })).item.status === 'scheduled', confirmText.slice(0, 80));
    await submitDialog();
    check('after confirming, the post is a draft and the message stays', (await agent.call('reelpulse.posts.get', { id: newId })).item.status === 'draft' && (await status()) === 'Post moved back to drafts.', await status());

    // 3 and 12. comment actions keep their message; the pinned comment is first
    const pinned = all.find(p => p.pinned_comment_id && p.status === 'published');
    await load('/posts/' + encodeURIComponent(pinned.id));
    check('pinned comment is shown first', (await page.ev(`document.querySelector('.comment-item')?.dataset.commentId`)) === pinned.pinned_comment_id);
    await page.ev(`[...document.querySelectorAll('.comment-item:not(.is-pinned) .comment-actions button')].find(b=>b.innerText==='Hide').click()`); await sleep(300); await ready();
    check('Hide shows "Comment hidden." after the reload', (await status()) === 'Comment hidden.', await status());
    await shot('desktop-post-moderation');

    await load('/posts/post-hike-carousel');
    const slides = await page.ev(`document.querySelectorAll('.slide-dot').length`);
    check('carousel draft shows its three photos', slides === 3, `${slides} slides`);
    await shot('desktop-post-carousel');

    // 11. not-found routes and a missing post
    for (const r of ['/zzz/unknown', '/planner/extra']) {
      await load(r);
      check(`not-found page for ${r}`, /Page not found/.test(await text()) && (await page.ev('document.title')).startsWith('Page not found'));
    }
    await load('/posts/nope');
    const nf = await text();
    check('missing post wording does not echo the ID', /Post not found/.test(nf) && !/nope/.test(nf), nf.slice(0, 80).replace(/\n/g, ' '));

    // 12. phone width: no sideways scrolling, disclosure badge and actions on screen
    await setSize(390, 844);
    for (const p of ['/', '/planner', '/insights', '/sponsors', '/circles', '/posts/' + encodeURIComponent(pinned.id)]) {
      await load(p);
      const sw = await page.ev('document.documentElement.scrollWidth');
      const offscreen = await page.ev(`[...document.querySelectorAll('#rp-main .badge, #rp-main button, #rp-main td')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>window.innerWidth+1||r.left<-1)}).length`);
      check(`390px ${p}: no sideways scrolling, nothing off screen`, sw <= 390 && offscreen === 0, `scrollWidth ${sw}, off-screen ${offscreen}`);
      await shot('mobile-' + (p === '/' ? 'profile-grid' : p.startsWith('/posts/') ? 'post-detail' : p.slice(1)));
    }
    await load('/planner');
    check('390px Planner shows the "Disclosure missing" badge on screen', await page.ev(`(()=>{const b=[...document.querySelectorAll('.badge')].find(x=>x.innerText==='Disclosure missing');if(!b)return 'none';const r=b.getBoundingClientRect();return r.right<=390&&r.left>=0})()`) === true);

    const errs = page.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/favicon/.test(e.params.entry.url || '')));
    check('no console errors', errs.length === 0, errs.slice(0, 3).map(e => JSON.stringify(e.params).slice(0, 200)).join(' || '));
  } catch (e) { check('script', false, e.stack); }
  finally {
    const report = { app: 'reelpulse', tested_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      dataset: 'datasets/history/seed.json', browser: 'Google Chrome, headless', viewports: ['1280x900', '390x844'],
      script: 'apps/reelpulse/scripts/gui-clickthrough.cjs', passed: results.filter(r => r.ok).length, total: results.length, checks: results };
    if (!process.argv.includes('--no-write')) fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`\n${report.passed}/${report.total} passed`);
    page?.close(); chrome.kill('SIGKILL'); process.exit(0);
  }
})();
