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
  const host = await start({ app: 'reelpulse', registry: prep.registry, stateDir, run, profile: 'sandbox' });
  const agent = new Client('reelpulse', 'agent', run, stateDir, 'rp-agent', { registry: prep.registry });
  await agent.initialize();
  let agentSeq = 0;
  const agentWrite = async (name, args) => {
    const v = (await agent.call('reelpulse.posts.list', {})).version;
    return agent.call(name, { ...args, expected_version: v, request_id: 'agent-' + (++agentSeq) });
  };
  let infraSeq = 0;
  const sponsorEvent = async payload => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event: {
    event_id: 'rp-sponsor-' + (++infraSeq), at: '2026-11-19T18:00:00Z', operation: 'reelpulse.sponsor.update', payload } });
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

    // 7. stale version: an outside change before submit is explained and keeps the form; sending again creates one draft
    await agentWrite('reelpulse.comments.hide', { post_id: 'post-h-2025-01a-brew', comment_id: (all.find(p => p.id === 'post-h-2025-01a-brew').comments.find(c => !c.hidden && c.author_role !== 'creator')).id });
    const before = (await posts()).length;
    await page.ev(`(()=>{const d=document.querySelector('dialog');const i=d.querySelectorAll('input');i[i.length-2].value='#cold_brew, #cafe';const b=d.querySelector('button[type=submit]');d.querySelector('form').requestSubmit();})()`);
    await sleep(500); await ready();
    const keptForm = await page.ev(`(()=>{const i=document.querySelectorAll('dialog input');return [i[0]?.value,i[i.length-2]?.value].join(' | ')})()`);
    check('create after an outside change explains it, keeps the form and creates nothing', (await posts()).length === before && keptForm === 'Cold brew ratios | #cold_brew, #cafe' && /changed in another tab or by the assistant/.test(await dialogErr()), keptForm + ' :: ' + await dialogErr());
    await page.ev(`(()=>{const f=document.querySelector('dialog form');f.requestSubmit();f.requestSubmit()})()`);
    await sleep(500); await ready();
    const after = await posts();
    check('sending again works, and a double submit creates one draft', after.length === before + 1 && !(await page.ev(`!!document.querySelector('dialog')`)), `${before} -> ${after.length}`);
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

    // 13. an outside change while this tab is open: each comment action reloads the page and explains
    const frenchId = 'post-h-2025-01a-brew';
    const comment = id => page.ev(`(()=>{const e=document.querySelector('[data-comment-id="${id}"]');return e&&{hidden:e.classList.contains('is-hidden'),pinned:e.classList.contains('is-pinned'),draft:e.querySelector('.inline-reply-form input')?.value??null,error:e.querySelector('.form-error')?.innerText||''}})()`);
    const act = async (id, name) => { await page.ev(`[...document.querySelectorAll('[data-comment-id="${id}"] .comment-actions button')].find(b=>b.innerText===${JSON.stringify(name)}).click()`); await sleep(300); await ready(); };
    const hiddenCount = async () => Number((await text()).match(/Hidden \((\d+)\)/)[1]);
    const CHANGED = /changed in another tab or by the assistant/;
    const open = async (id = frenchId) => { await load('/posts/' + id); return (await agent.call('reelpulse.posts.get', { id })).item.comments.filter(c => !c.hidden && !c.pinned && c.author_role !== 'creator'); };
    for (const action of ['Pin', 'Hide']) {
      const [target] = await open();
      const n0 = await hiddenCount();
      const w = await agentWrite('reelpulse.comments.hide', { post_id: frenchId, comment_id: target.id });
      await act(target.id, action);
      const c = await comment(target.id);
      check(`${action} after an outside hide: the page reloads and explains`, w.status === 'committed' && c.hidden && (await hiddenCount()) === n0 + 1 && CHANGED.test(await status()), JSON.stringify({ c, before: n0, after: await hiddenCount(), status: await status() }));
      if (action === 'Pin') await shot('desktop-post-outside-change');
    }
    {
      const replyPost = 'post-h-2025-04b-bean';
      const [target] = await open(replyPost);
      await act(target.id, 'Reply');
      const typed = 'Try a coarser grind first, then pour slowly.';
      await page.ev(`(()=>{const i=document.querySelector('[data-comment-id="${target.id}"] .inline-reply-form input');i.value=${JSON.stringify(typed)};i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await agentWrite('reelpulse.posts.create_draft', { title: 'Assistant draft: grind size chart', format: 'reel', topic_angle: 'Brew method basics', caption: '', tags: [], paid_partnership: false });
      const send = async () => { await page.ev(`document.querySelector('[data-comment-id="${target.id}"] .inline-reply-form').requestSubmit()`); await sleep(300); await ready(); };
      await send();
      const c = await comment(target.id);
      check('Reply after an outside change: the typed text is kept and the error shows', c.draft === typed && CHANGED.test(c.error), JSON.stringify(c));
      await send();
      const replies = (await agent.call('reelpulse.posts.get', { id: replyPost })).item.comments.filter(x => x.text === typed);
      check('sending the kept reply again posts it once', replies.length === 1 && replies[0].parent_comment_id === target.id && (await status()) === 'Reply posted.' && (await comment(target.id)).draft === null, `${replies.length} replies, ${await status()}`);
    }

    // 14. pictures beside every commenter, sponsor brand and circle member
    const pics = sel => page.ev(`(()=>{const r=[...document.querySelectorAll(${JSON.stringify(sel)})];const im=r.map(e=>e.querySelector('img.rp-avatar-mini'));return {rows:r.length,shown:im.filter(i=>i&&i.complete&&i.naturalWidth>0&&i.getBoundingClientRect().width>=28).length,src:[...new Set(im.map(i=>i&&i.getAttribute('src')))]}})()`);
    const allShown = p => p.rows > 0 && p.shown === p.rows;
    const sponsored = all.find(p => p.status === 'published' && p.comments.some(c => c.author_role === 'sponsor' && !c.hidden));
    await load('/posts/' + encodeURIComponent(sponsored.id));
    const cp = await pics('.comment-item');
    check('every comment has a profile picture; sponsors show their brand', allShown(cp) && cp.src.some(s => s.startsWith('/brands/')) && cp.src.includes('/default-avatar.svg'), JSON.stringify(cp));
    await clickNav('/sponsors');
    const bp = await pics('.info-card');
    check('every Brand Deals card has its brand picture', allShown(bp) && bp.src.length === 4 && bp.src.every(s => s.startsWith('/brands/')), JSON.stringify(bp));
    await clickNav('/circles');
    check('every circle member has a profile picture', allShown(await pics('.info-card')));

    await load('/posts/post-hike-carousel');
    const slides = await page.ev(`document.querySelectorAll('.slide-dot').length`);
    check('carousel draft shows its three photos', slides === 3, `${slides} slides`);
    await shot('desktop-post-carousel');

    // 15. a double click acts once and shows no false "changed in another tab" warning
    const dbl = async (sel, name) => {
      const at = await page.ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.innerText===${JSON.stringify(name)});b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
      for (const clickCount of [1, 2]) for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount });
      await sleep(300); await ready();
    };
    {
      const [a, b] = await open('post-h-2025-04b-bean');
      await dbl(`[data-comment-id="${a.id}"] button`, 'Reply');
      check('double click on Reply leaves the reply form open', (await comment(a.id)).draft === '');
      const target = b || a;
      for (const [name, done] of [['Pin', 'Comment pinned. It now shows first.'], ['Hide', 'Comment hidden.']]) {
        const n0 = (await agent.call('reelpulse.posts.get', { id: 'post-h-2025-04b-bean' })).item.comments.filter(c => c.hidden).length;
        await dbl(`[data-comment-id="${target.id}"] button`, name);
        const n1 = (await agent.call('reelpulse.posts.get', { id: 'post-h-2025-04b-bean' })).item.comments.filter(c => c.hidden).length;
        check(`double click on ${name} acts once, without a warning`, (await status()) === done && n1 - n0 === (name === 'Hide' ? 1 : 0), await status());
      }
      await load('/circles');
      const choose = n => page.ev(`(()=>{const s=document.querySelectorAll('.info-card select')[${n}];s.value=[...s.options].find(o=>o.value!==s.value).value;s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()`);
      await choose(0); const second = await choose(2);
      await dbl('.info-card button', 'Save Permissions');
      check('double click on Save Permissions saves once, without a warning', /^Saved: /.test(await status()), await status());
      check('saving one member keeps the choice made for another', (await page.ev(`document.querySelectorAll('.info-card select')[2].value`)) === second);
    }

    // 16. a post with comments can be taken down and published again
    {
      const id = 'post-h-2025-04b-bean', n0 = (await agent.call('reelpulse.posts.get', { id })).item.comments.length;
      await load('/posts/' + id);
      for (const name of ['Unpublish', 'Publish Now']) { await page.ev(`[...document.querySelectorAll('.post-actions-bar button')].find(b=>b.innerText===${JSON.stringify(name)}).click()`); await sleep(300); await submitDialog(); }
      const item = (await agent.call('reelpulse.posts.get', { id })).item;
      check('a post with comments is published again with its comments', item.status === 'published' && item.comments.length === n0 && n0 > 0 && /^Published to /.test(await status()) && /Was published before; earlier comments are kept/.test(await text()), `${n0} comments, ${await status()}`);
    }

    // 17. a sponsor change cancels a schedule: the old message goes and every page says why
    {
      const id = 'post-h-2026-12b-brew', { item } = await agent.call('reelpulse.posts.get', { id });
      await load('/posts/' + id);
      await page.ev(`[...document.querySelectorAll('.post-actions-bar button')].find(b=>b.innerText==='Audience').click()`); await sleep(300);
      await page.ev(`(()=>{const s=document.querySelector('dialog select');s.value=[...s.options].find(o=>o.value!==s.value).value})()`); await submitDialog();
      const said = await status();
      const ev = await sponsorEvent({ sponsor_id: item.sponsor_id, post_id: id, approved: false });
      await page.ev(`[...document.querySelectorAll('.post-info-pane .tab-pill')].find(b=>b.innerText.startsWith('Visible')).click()`); await sleep(300); await ready();
      const WHY = /Schedule cancelled on .* PT: the sponsor approval was withdrawn\./;
      check('after a sponsor cancels a schedule, the old message is gone and the post says why', ev.status === 'committed' && /^Audience changed/.test(said) && (await status()) === 'Up to date' && WHY.test(await text()), `${ev.status} ${ev.message || ''} :: ${said} -> ${await status()}`);
      await shot('desktop-post-schedule-cancelled');
      for (const p of ['/planner', '/sponsors']) { await clickNav(p); check(`${p} says why the schedule was cancelled`, WHY.test(await text())); }
    }

    // 18. disclosure follows the sponsor's rule; a long title without a topic is accepted
    {
      const missing = () => page.ev(`[...document.querySelectorAll('tr')].some(r=>r.innerText.includes('Small-kitchen storage')&&r.innerText.includes('Disclosure missing'))`);
      const sp = (await agent.call('reelpulse.posts.get', { id: 'post-draft-storage' })).item.sponsor_id;
      await clickNav('/planner'); const was = await missing();
      const ev = await sponsorEvent({ sponsor_id: sp, post_id: 'post-draft-storage', disclosure_required: false });
      await clickNav('/planner');
      check('Planner drops "Disclosure missing" when the sponsor no longer requires it', was && ev.status === 'committed' && !(await missing()), `${was} ${ev.status}`);
      await page.ev(`[...document.querySelectorAll('.rp-header button')].find(b=>b.innerText.includes('Create')).click()`); await sleep(300);
      const long = 'Long title '.repeat(14).trim();
      await page.ev(`document.querySelector('dialog input').value=${JSON.stringify(long)}`); await submitDialog();
      check('a long title without a topic creates a draft', (await posts()).some(p => p.title === long), await dialogErr());
    }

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

    {
      const [target] = await open('post-h-2025-04b-bean');
      await act(target.id, 'Hide');
      const seen = await page.ev(`(()=>{const r=document.getElementById('rp-status').getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight})()`);
      check('390px: the message after an action is on screen', seen && (await status()) === 'Comment hidden.', await status());
      await shot('mobile-action-message');
    }

    const errs = page.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/favicon/.test(e.params.entry.url || '')));
    check('no console errors', errs.length === 0, errs.slice(0, 3).map(e => JSON.stringify(e.params).slice(0, 200)).join(' || '));
  } catch (e) { check('script', false, e.stack); }
  finally {
    const report = { app: 'reelpulse', tested_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      dataset: 'datasets/history/seed.json', browser: 'Google Chrome, headless', viewports: ['1280x900', '390x844'],
      script: 'apps/reelpulse/scripts/gui-clickthrough.cjs', passed: results.filter(r => r.ok).length, total: results.length, checks: results };
    if (!process.argv.includes('--no-write')) fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`\n${report.passed}/${report.total} passed`);
    page?.close(); chrome.kill('SIGKILL'); await agent.close(); await infra.close(); process.exit(0);
  }
})();
