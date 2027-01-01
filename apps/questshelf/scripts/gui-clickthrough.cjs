'use strict';
// Headless-Chrome click-through of QuestShelf as a user, on the default seed and on the full
// 2025-2026 evaluation seed, at 1280x900 and 390x844. What the pages say is compared with what the
// Agent tools return. Writes evidence/gui-clickthrough.json.
// Run from the repository root: node apps/questshelf/scripts/gui-clickthrough.cjs [screenshot folder]
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const APP = path.resolve(__dirname, '..'), RT = path.resolve(APP, '../../runtime');
const SHOTS = process.argv[2] || null;
const { prepare } = require(path.join(RT, 'prepare.cjs'));
const { Client } = require(path.join(RT, 'client.cjs'));
const { start } = require(path.join(RT, 'web/server.cjs'));
const json = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const Q = JSON.stringify;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 300) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? ' :: ' + String(detail).slice(0, 300) : '')); };
const same = (a, b) => Q(a) === Q(b);

async function openApp(seed) {
  const prep = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-click-')), run = 'questshelf-click';
  const opened = [() => prep.cleanup()];
  let chrome, prof, seq = 0;
  const close = async () => {
    if (chrome) { const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, sleep(3000)]); }
    for (const f of opened.reverse()) await f();
    for (const d of [stateDir, prof]) if (d) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  try {
    const infra = new Client('questshelf', 'infra', run, stateDir, 'click-infra', { registry: prep.registry });
    opened.push(() => infra.close());
    await infra.initialize();
    const snapshot = () => infra.call('env.snapshot');
    await infra.call('env.reset', { expected_version: (await snapshot()).version, profile: 'sandbox' });
    if (seed === 'eval') {
      const dir = 'datasets/eval-2025-2026/';
      const loaded = await infra.call('env.load_seed', { expected_version: (await snapshot()).version, request_id: 'click-load', virtual_now: json(dir + 'clock.json').initial_time, data: json(dir + 'seed.json') });
      check('eval: the evaluation seed loads', loaded.status === 'ready', loaded.status + ' ' + (loaded.message || ''));
    }
    const host = await start({ app: 'questshelf', registry: prep.registry, stateDir, run, profile: 'sandbox' });
    opened.push(() => host.close());
    const agent = new Client('questshelf', 'agent', run, stateDir, 'click-agent', { registry: prep.registry });
    opened.push(() => agent.close());
    await agent.initialize();
    const version = async () => (await snapshot()).version;

    prof = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-chrome-'));
    chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
    const portFile = path.join(prof, 'DevToolsActivePort');
    for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
    const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    opened.push(() => ws.close());
    let id = 0; const pending = new Map(), errors = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    };
    const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(Q({ id, method, params })); });
    const ev = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw Error(Q(r.result.exceptionDetails).slice(0, 400));
      return r.result?.result?.value;
    };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__n=0;const f=window.fetch;window.fetch=async(...a)=>{window.__n++;try{return await f(...a)}finally{window.__n--}}' });
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    const ready = async () => { for (let i = 0, q = 0; i < 500 && q < 8; i++) { await sleep(30); q = await ev('window.__n===0&&document.readyState==="complete"').catch(() => false) ? q + 1 : 0; } };
    const go = async p => { await send('Page.navigate', { url: host.url + p }); await sleep(120); await ready(); };
    // The visible button or link with this text, inside the open dialog when there is one.
    const click = async (label, times = 1) => {
      const p = await ev(`(()=>{const top=document.querySelector('dialog[open]')||document;const e=[...top.querySelectorAll('button,a')].filter(e=>e.getClientRects().length).find(e=>e.innerText.trim()===${Q(label)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
      if (!p) throw Error('no visible control "' + label + '"');
      for (let i = 1; i <= times; i++) for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: i });
      await sleep(80); await ready();
    };
    const field = f => `document.querySelector('dialog[open] [data-field="${f}"]')`;
    const type = async (f, text) => { await ev(`${field(f)}.focus();${field(f)}.select()`); await send('Input.insertText', { text }); };
    const pick = (f, ...values) => ev(`(()=>{const s=${field(f)};if(s.tagName==='SELECT'){for(const o of s.options)o.selected=${Q(values)}.includes(o.value);s.dispatchEvent(new Event('change',{bubbles:true}))}else{const want=new Set(${Q(values)});for(const b of s.querySelectorAll('input[type=checkbox]')){const nxt=want.has(b.value);if(b.checked!==nxt)b.click();}}})()`);
    const picked = f => ev(`(()=>{const s=${field(f)};return s.tagName==='SELECT'?[...s.selectedOptions].map(o=>o.value):[...s.querySelectorAll('input[type=checkbox]:checked')].map(b=>b.value)})()`);
    const text = (sel = 'main') => ev(`[...document.querySelectorAll(${Q(sel)})].map(e=>e.innerText).join('\\n')`);
    await size(1280, 900);
    await send('Page.navigate', { url: host.accessUrl }); await sleep(400); await ready();
    return {
      ev, go, click, field, type, pick, picked, text, size, ready, errors, close,
      dialogOpen: () => ev(`!!document.querySelector('dialog[open]')`),
      formError: () => text('.form-error'),
      call: (name, args = {}) => agent.call('questshelf.' + name, args),
      write: async (name, args) => agent.call('questshelf.' + name, { ...args, expected_version: await version(), request_id: 'click-w' + ++seq }),
      event: async (operation, payload, at) => infra.call('env.apply_event', { expected_version: await version(), event: { event_id: 'click-ev-' + ++seq, at, operation: 'questshelf.' + operation, payload } }),
      advance: async virtual_now => infra.call('env.advance_time', { expected_version: await version(), request_id: 'click-t' + ++seq, virtual_now }),
      shot: async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); },
    };
  } catch (e) { await close(); throw e; }
}

// Cards of one grid without a loaded cover that fills an uncut 2:3 box.
const badCovers = sel => `[...document.querySelectorAll(${Q(sel)})].filter(c=>{const b=c.querySelector('.cover-img-wrap').getBoundingClientRect(),i=c.querySelector('.cover-img-wrap img');if(!i||!i.naturalWidth)return true;const r=i.getBoundingClientRect();return Math.abs(r.width-b.width)>2||Math.abs(r.height-b.height)>2||Math.abs(r.width/r.height-2/3)>0.02}).map(c=>c.innerText.split('\\n')[0])`;
const excludedOnPage = `[...document.querySelectorAll('.journal-list .panel-card strong')].map(e=>e.innerText)`;

async function covers(w, label, url, sel) {
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    await w.size(width, height); await w.go(url);
    const n = await w.ev(`document.querySelectorAll(${Q(sel)}).length`), bad = await w.ev(badCovers(sel));
    check(`${label} at ${width} px: every card shows its whole cover`, n > 0 && bad.length === 0, n + ' cards' + (bad.length ? ', bad: ' + bad.join(', ') : ''));
  }
  await w.size(1280, 900);
}

async function phonePages(w, seed, pages) {
  await w.size(390, 844);
  for (const p of pages) {
    await w.go(p);
    const wide = await w.ev('document.documentElement.scrollWidth'), broken = await w.ev(`[...document.images].filter(i=>i.complete&&!i.naturalWidth).length`);
    check(`${seed}: ${p} at 390 px has no sideways scroll and no broken picture`, wide <= 390 && broken === 0, wide + ' px, ' + broken + ' broken');
  }
  await w.size(1280, 900);
}

async function defaultSeed(w) {
  await covers(w, 'default: Home', '/', '.cover-card');
  await covers(w, 'default: library', '/library', '.cover-card');
  await covers(w, 'default: game page', '/games/game-balatro', '.game-poster-box');
  await covers(w, 'default: Recommended, my backlog', '/recommended', '.rec-card');
  await covers(w, 'default: Recommended, full catalog', '/recommended?pool=catalog', '.rec-card');
  await covers(w, 'default: poll candidates', '/polls', '.cand-card');
  for (const [name, url] of [['01-home-cover-grid', '/'], ['02-game-detail-hltb', '/games/game-hades-ii'], ['04-play-log-journal', '/journal'], ['05-recommendations', '/recommended'], ['07-friends-and-poll-live', '/polls']]) { await w.go(url); await w.shot(name); }

  // The excluded list is the one the ranking uses, also for games ruled out by a dropped game's reasons.
  const excludedNow = async () => {
    const r = await w.call('recommend.rank', { pool: 'backlog', limit: 12, include_excluded: true });
    await w.go('/recommended');
    const page = await w.ev(excludedOnPage), ranked = await w.ev(`[...document.querySelectorAll('.rec-card strong')].map(e=>e.innerText)`);
    return { page, agrees: same(page, r.excluded.map(e => e.title)) && same(ranked, r.recommendations.map(e => e.title)), overlap: ranked.filter(t => page.includes(t)) };
  };
  const before = await excludedNow();
  check('the excluded list and the ranking agree with the Agent tool', before.agrees && !before.overlap.length, before.page.join(', '));
  await w.go('/games/game-balatro'); await w.click('Log hours / update shelf');
  await w.pick('status', 'dropped'); await w.pick('drop_reasons', 'too_long'); await w.click('Save shelf entry', 2);
  check('dropping a game with a play history saves once', !await w.dialogOpen() && /Drop reasons:\s*too long/i.test(await w.text('.shelf-box')), await w.text('#status'));
  const dropped = await excludedNow();
  check('games ruled out by a dropped game are listed as excluded', dropped.agrees && !dropped.overlap.length && ["Baldur's Gate 3", 'Monster Hunter Wilds', 'Balatro'].every(t => dropped.page.includes(t)), dropped.page.join(', '));
  const why = await w.ev(`[...document.querySelectorAll('.journal-list .panel-card')].find(e=>e.innerText.startsWith("Baldur's Gate 3"))?.innerText||''`);
  check('the reason names the dropped game', /too long/.test(why) && /you dropped Balatro/.test(why), why.replace(/\n/g, ' | '));
  const setStatus = async st => { await w.go('/games/game-balatro'); await w.click('Log hours / update shelf'); await w.pick('status', st); };
  await setStatus('playing'); await w.click('Save shelf entry');
  check('taking a drop back saves without clearing the drop reasons by hand', !await w.dialogOpen(), await w.formError());
  const undone = await excludedNow();
  check('after taking it back the excluded list is as before', undone.agrees && same(undone.page, before.page), undone.page.join(', '));
  await setStatus('dropped'); await w.pick('drop_reasons', 'too_long'); await w.click('Save shelf entry');
  check('dropping it again excludes the same games again', same((await excludedNow()).page, dropped.page));
  await setStatus('playing'); await w.click('Save shelf entry');
  // Picking drop reasons before switching status to Dropped (including after a refusal) keeps them selected.
  await w.go('/games/game-balatro'); await w.click('Log hours / update shelf');
  await w.pick('drop_reasons', 'too_long'); await w.click('Save shelf entry');
  const dropRefused = await w.formError();
  await w.pick('status', 'dropped'); await w.click('Save shelf entry');
  const balatroAfter = (await w.call('shelf.list')).shelves.find(s => s.game_id === 'game-balatro');
  check('shelf dialog keeps drop reasons when status is switched to Dropped after refusal', /only be saved when the shelf status is Dropped/.test(dropRefused) && !await w.dialogOpen() && same(balatroAfter?.drop_reasons || [], ['too_long']), `${dropRefused} -> ${JSON.stringify(balatroAfter?.drop_reasons)}`);
  await setStatus('playing'); await w.click('Save shelf entry');

  // Shelf dialog: values written over MCP, notes of only spaces, and an out-of-date page.
  const shelf = async id => (await w.call('shelf.list')).shelves.find(s => s.game_id === id);
  await w.write('shelf.upsert', { game_id: 'game-dredge', status: 'playing', hours_logged: 1.25, rating: 8.25, note: '   ' });
  check('a note of only spaces is stored as no note', (await shelf('game-dredge')).note === '');
  await w.go('/journal'); const jr = await w.ev(`document.querySelector('.journal-row-note').innerText`);
  await w.go('/games/game-dredge'); const gr = await w.ev(`document.querySelector('.game-feed-row .journal-row-note').innerText`);
  check('an entry without a note reads the same in the play log and on the game page', jr.length > 5 && gr.startsWith(jr), jr + ' / ' + gr);
  await w.click('Log hours / update shelf'); await w.type('note', 'Kept while out of date');
  await w.write('preferences.update', { min_hud_font_pt: 12 });
  await w.click('Save shelf entry');
  check('a save from an out-of-date page is refused in words and keeps the typed text', /changed in another session/.test(await w.formError()) && await w.ev(w.field('note') + '.value') === 'Kept while out of date', await w.formError());
  await w.click('Cancel'); await w.click('Refresh'); await w.click('Log hours / update shelf'); await w.click('Save shelf entry');
  const saved = await shelf('game-dredge');
  check('1.25 hours and a rating of 8.25 can be saved from the page', !await w.dialogOpen() && saved.hours_logged === 1.25 && saved.rating === 8.25);

  // Polls: vote again, edit without changes, blank titles.
  const poll = async id => (await w.call('poll.list')).polls.find(p => p.poll_id === id);
  const open = (await w.call('poll.list')).polls.find(p => p.status === 'open');
  const mine = p => p.votes.find(v => !p.invited_friend_ids.includes(v.voter_id));
  await w.go('/polls'); await w.click('Cast vote');
  const multiInVoteDlg = await w.ev(`document.querySelectorAll('dialog[open] select[multiple]').length`);
  const voteCheckboxes = await w.ev(`document.querySelectorAll('dialog[open] [data-field="selected_game_ids"] input[type=checkbox]').length`);
  check('R5 M3: Cast vote dialog uses checkboxes (0 select[multiple])', multiInVoteDlg === 0 && voteCheckboxes >= 2, `multi=${multiInVoteDlg} boxes=${voteCheckboxes}`);
  check('the vote dialog starts from the vote already cast', same((await w.picked('selected_game_ids')).sort(), mine(open).selected_game_ids.slice().sort()) && await w.ev(w.field('note') + '.value') === mine(open).note);
  await w.click('Submit vote', 2);
  const voted = await poll(open.poll_id);
  check('voting again keeps the note and does not add a vote', mine(voted).note === mine(open).note && voted.votes.length === open.votes.length);
  await w.click('Edit poll');
  const beforeInvited = await w.picked('invited_friend_ids');
  const unpickedFriend = await w.ev(`document.querySelector('dialog[open] [data-field="invited_friend_ids"] input[type=checkbox]:not(:checked)')?.value || ''`);
  if (unpickedFriend) await w.ev(`document.querySelector('dialog[open] [data-field="invited_friend_ids"] input[value="' + ${Q(unpickedFriend)} + '"]').click()`);
  const afterInvited = await w.picked('invited_friend_ids');
  if (unpickedFriend) await w.ev(`document.querySelector('dialog[open] [data-field="invited_friend_ids"] input[value="' + ${Q(unpickedFriend)} + '"]').click()`);
  check('R5 M3: editing an existing poll lets a single click add a friend without clearing already-invited friends',
    beforeInvited.length >= 1 && Boolean(unpickedFriend) && afterInvited.length === beforeInvited.length + 1 && beforeInvited.every(id => afterInvited.includes(id)),
    `${JSON.stringify(beforeInvited)} -> ${JSON.stringify(afterInvited)}`);
  await w.click('Save poll changes');
  check('saving a poll without changes keeps the game order', same((await poll(open.poll_id)).candidate_game_ids, open.candidate_game_ids));
  await w.click('Edit poll'); await w.type('title', '   '); await w.click('Save poll changes');
  const pageSays = await w.formError(), mcpSays = await w.write('poll.update', { poll_id: open.poll_id, title: '   ' });
  check('a title of only spaces is refused alike on the page and over MCP', mcpSays.status === 'invalid_arguments' && pageSays === mcpSays.message, pageSays);
  await w.click('Cancel');

  // Events: a friend buys a game on a second platform; the voting time runs out.
  const now = '2026-12-11T17:00:00-08:00';
  const friends = (await w.call('friends.list')).friends, games = (await w.call('catalog.search')).items;
  let twice;
  for (const f of friends) for (const o of f.owned_games) {
    const g = games.find(x => x.id === o.game_id), platform = f.platforms.find(p => p !== o.platform && g.platforms.includes(p));
    if (platform && !twice) twice = { f, g, platform };
  }
  const added = await w.event('friend.library_update', { friend_id: twice.f.friend_id, game_id: twice.g.id, platform: twice.platform, action: 'add' }, now);
  await w.go('/polls');
  const row = await w.ev(`[...document.querySelectorAll('.friend-row')].find(e=>e.innerText.includes(${Q(twice.f.name)})).innerText`);
  check('a game a friend owns on two platforms is one game in the directory', added.status === 'committed' && row.split(twice.g.title).length === 2 && row.includes(new Set(twice.f.owned_games.map(o => o.game_id)).size + ' owned game'), row);
  await w.advance(new Date(Date.parse(open.closes_at) + 60000).toISOString());
  await w.go('/');
  check('Home says that voting has ended', (await w.text()).includes('Voting on “' + open.title + '” has ended. Close the poll to see the winner.'));
  const newPoll = async title => { await w.click('New game-night poll'); await w.type('title', title); await w.ev(`document.querySelector('dialog[open] .check-row input').click()`); await w.click('Create poll', 2); };
  await newPoll('Next week');
  check('a new poll is refused with the step that is missing', /has ended, but that poll is not closed yet/.test(await w.formError()), await w.formError());
  await w.shot('06-poll-conflict-rejected');
  await w.click('Cancel'); await w.go('/polls');
  check('after the deadline voting is no longer offered', !/Cast vote|Edit poll/.test(await w.text()) && /Voting ended/.test(await w.text()));
  await w.click('Close poll'); await w.click('Close poll & tally winner', 2);
  const closed = await poll(open.poll_id), names = closed.winner_game_ids.map(g => games.find(x => x.id === g).title);
  check('closing names the winner the Agent tool gives', closed.status === 'closed' && (await w.text()).includes('Winner: ' + names.join(' & ')), names.join(' & '));
  await newPoll('Nobody came');
  const made = (await w.call('poll.list')).polls.filter(p => p.title === 'Nobody came');
  check('a double click creates one poll', made.length === 1, made.length + ' polls');
  await w.click('Close poll'); await w.click('Close poll & tally winner');
  check('a poll closed without votes says so', (await w.text()).includes('Nobody voted on this poll, so it has no winner.'));

  // Round-2 regression checks:
  // 1. Slow typing in header search keeps focus and full text across 180ms debounce redraws.
  await w.go('/library');
  await w.ev(`(()=>{const i=document.querySelector('.top-search');i.focus();i.value='b';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(300);
  const keptFocusAfterPause = await w.ev(`document.activeElement===document.querySelector('.top-search')`);
  await w.ev(`(()=>{const i=document.querySelector('.top-search');i.value='balatro';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(300);
  const searchVal = await w.ev(`document.querySelector('.top-search').value`), searchFocused = await w.ev(`document.activeElement===document.querySelector('.top-search')`);
  check('header search keeps focus and typed text during slow typing', keptFocusAfterPause && searchFocused && searchVal === 'balatro' && (await w.text()).includes('Balatro'), `focus=${keptFocusAfterPause}/${searchFocused} val=${searchVal}`);

  // 2. Pressing Enter inside the poll candidate search only filters and does not submit the dialog.
  await w.go('/polls');
  const pollsBeforeEnter = (await w.call('poll.list')).polls.length;
  await w.click('New game-night poll');
  await w.type('title', 'Enter Filter Check');
  await w.ev(`document.querySelector('dialog[open] .check-row input').click()`);
  await w.ev(`(()=>{const s=document.querySelector('dialog[open] input[type="search"]');s.focus();s.value='Deep Rock';s.dispatchEvent(new Event('input',{bubbles:true}));const ev=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});s.dispatchEvent(ev);return ev.defaultPrevented})()`);
  await sleep(250);
  const stillOpenAfterEnter = await w.dialogOpen(), pollsAfterEnter = (await w.call('poll.list')).polls.length;
  check('Enter in poll candidate search does not submit the poll dialog', stillOpenAfterEnter && pollsAfterEnter === pollsBeforeEnter, `open=${stillOpenAfterEnter} polls=${pollsBeforeEnter}->${pollsAfterEnter}`);
  await w.click('Create poll');

  // 3. Same-clock ordering: newly created poll opens first on /polls; 4 play-log writes at same clock appear newest-first.
  await w.go('/polls');
  const activePollTitle = await w.ev(`document.querySelector('.poll-list-item[aria-pressed="true"]')?.innerText||''`);
  check('newest poll created at the same clock time opens first on /polls', activePollTitle.includes('Enter Filter Check'), activePollTitle.replace(/\n+/g, ' | '));
  await w.write('shelf.upsert', { game_id: 'game-balatro', status: 'playing', hours_logged: 20, note: 'SameClock-1' });
  await w.write('shelf.upsert', { game_id: 'game-celeste', status: 'completed', hours_logged: 12, note: 'SameClock-2' });
  await w.write('shelf.upsert', { game_id: 'game-slay-the-spire-2', status: 'completed', owned_platforms: ['pc'], hours_logged: 0, note: '' });
  await w.write('shelf.upsert', { game_id: 'game-balatro', status: 'playing', hours_logged: 21, note: 'SameClock-4' });
  await w.go('/journal');
  const top4Notes = await w.ev(`[...document.querySelectorAll('.journal-row')].slice(0,4).map(r=>r.querySelector('.journal-row-note').innerText)`);
  const stsRowMeta = await w.ev(`[...document.querySelectorAll('.journal-row')].find(r=>r.innerText.includes('Slay the Spire 2'))?.querySelector('.journal-row-meta')?.innerText||''`);
  check('same-clock play-log entries appear newest first across games', top4Notes[0] === 'SameClock-4' && top4Notes[1] === 'Finished on PC.' && top4Notes[2] === 'SameClock-2' && top4Notes[3] === 'SameClock-1', JSON.stringify(top4Notes));
  // 4. Completed with 0 hours shows "0 h", not "Not started".
  check('Play Log shows 0 h (not "Not started") for Completed game with 0 hours', /Completed/.test(stsRowMeta) && /\b0 h\b/.test(stsRowMeta) && !/Not started/.test(stsRowMeta), stsRowMeta.replace(/\n+/g, ' | '));
  // 5. Changing owned_platforms later does not mutate the older log entry.
  await w.write('shelf.upsert', { game_id: 'game-slay-the-spire-2', status: 'completed', owned_platforms: ['pc', 'handheld'], hours_logged: 1, note: '' });
  await w.go('/journal');
  const stsNotes = await w.ev(`[...document.querySelectorAll('.journal-row')].filter(r=>r.innerText.includes('Slay the Spire 2')).map(r=>r.querySelector('.journal-row-note').innerText)`);
  check('updating owned_platforms does not change older play-log entries', stsNotes[0] === 'Finished on PC, Handheld.' && stsNotes[1] === 'Finished on PC.', JSON.stringify(stsNotes));

  // Round-3 regression checks (2026-12-28 full sweep):
  // R3-2: Shelf dialog keeps typed play-log note across stale_version and second Save commits.
  await w.go('/games/game-celeste');
  await w.click('Log hours / update shelf');
  await w.type('note', 'Kept note across friend event');
  const r3EvAt = new Date(Date.parse(open.closes_at) + 120000).toISOString();
  const r3EvRes = await w.event('friend.library_update', { friend_id: twice.f.friend_id, game_id: twice.g.id, platform: twice.platform, action: 'remove' }, r3EvAt);
  if (r3EvRes.status !== 'committed') throw Error('R3-2 event failed: ' + JSON.stringify(r3EvRes));
  await w.click('Save shelf entry');
  const r3StaleOpen = await w.dialogOpen();
  const r3StaleNote = await w.ev(`document.querySelector('dialog[open] [data-field="note"]')?.value||''`);
  const r3StaleErr = await w.formError();
  await w.click('Save shelf entry');
  const r3AfterRetryClosed = !await w.dialogOpen();
  const r3CelesteShelf = (await w.call('shelf.list')).shelves.find(s => s.game_id === 'game-celeste');
  check('shelf dialog keeps typed note on stale_version and second Save commits', r3StaleOpen && r3StaleNote === 'Kept note across friend event' && /another session/i.test(r3StaleErr) && r3AfterRetryClosed && r3CelesteShelf?.note === 'Kept note across friend event', JSON.stringify({ r3StaleOpen, r3StaleNote, r3AfterRetryClosed, saved: r3CelesteShelf?.note }));

  // R3-7: Saving shelf while scrolled shows visible toast in viewport.
  await w.ev(`window.scrollTo(0, 350)`); await sleep(100);
  await w.click('Log hours / update shelf');
  await w.click('Save shelf entry');
  const r3ToastVis = await w.ev(`(()=>{const t=document.querySelector('.qs-toast');if(!t||t.hidden)return false;const r=t.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight&&/Updated shelf entry/.test(t.innerText)})()`);
  check('shelf save confirmation toast is visible on screen when scrolled', r3ToastVis, String(r3ToastVis));

  // R3-3: Back after header search clears search box on Home.
  await w.go('/');
  await w.ev(`(()=>{const i=document.querySelector('.top-search');i.focus();i.value='hades';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(350);
  await w.ev(`history.back()`); await sleep(400);
  const r3BackPath = await w.ev('location.pathname'), r3BackSearch = await w.ev(`document.querySelector('.top-search').value`);
  check('Back after header search clears search text on Home', r3BackPath === '/' && r3BackSearch === '', `${r3BackPath} | "${r3BackSearch}"`);

  // R3-6: Tune recommendations max_hours > 500 keeps dialog open and names limit.
  await w.go('/recommended');
  await w.click('Tune recommendations');
  await w.type('max_hours', '600');
  await w.click('Apply filters');
  const r3MaxHrsOpen = await w.dialogOpen(), r3MaxHrsErr = await w.formError(), r3MaxHrsUrl = await w.ev('location.search');
  await w.click('Cancel');
  check('Tune recommendations max_hours > 500 stays open, names limit, and keeps URL clean', r3MaxHrsOpen && /500/.test(r3MaxHrsErr) && !r3MaxHrsUrl.includes('600'), `${r3MaxHrsOpen} | ${r3MaxHrsErr} | ${r3MaxHrsUrl}`);

  // R3-8: Field-specific limits (hours > 5000), non-Latin muted tag preserved, Back closes open dialog, Refresh keeps focus.
  await w.go('/games/game-celeste');
  await w.click('Log hours / update shelf');
  await w.type('hours_logged', '6000');
  await w.click('Save shelf entry');
  const r3HrsErr = await w.formError();
  await w.shot('03-shelf-invalid-hours-error');
  await w.ev(`history.back()`); await sleep(300);
  const r3BackClosedDialog = !await w.dialogOpen();
  check('hours > 5000 names limit and Back closes an open dialog', /5000/.test(r3HrsErr) && r3BackClosedDialog, `${r3HrsErr} | closed=${r3BackClosedDialog}`);
  await w.go('/');
  await w.click('Preferences');
  await w.type('muted_tags', 'ホラー, horror');
  await w.click('Save preferences');
  const r3Prefs = (await w.call('preferences.get')).preferences;
  check('non-Latin (Japanese) muted tag is saved and not dropped', (r3Prefs.muted_tags || []).includes('ホラー') && (r3Prefs.muted_tags || []).includes('horror'), JSON.stringify(r3Prefs.muted_tags));
  await w.ev(`(()=>{const b=[...document.querySelectorAll('.header-controls button')].find(x=>x.innerText==='Refresh');b.focus();b.click()})()`);
  await sleep(350);
  const r3RefreshFocused = await w.ev(`document.activeElement?.innerText==='Refresh'`);
  check('Refresh button retains keyboard focus after refresh', r3RefreshFocused, String(r3RefreshFocused));

  // R3-1: Double-tap on dialog open is ignored (same-spot pointer click within guard window does not confirm Close poll).
  await w.go('/polls');
  const r3OpenPoll = (await w.call('poll.list')).polls.find(p => p.status === 'open');
  if (r3OpenPoll) {
    await w.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText==='Close poll');const r=b.getBoundingClientRect();window.__tapPt={x:r.left+r.width/2,y:r.top+r.height/2};b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:window.__tapPt.x,clientY:window.__tapPt.y}));b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:window.__tapPt.x,clientY:window.__tapPt.y}));})()`);
    await sleep(120);
    await w.ev(`(()=>{const sub=document.querySelector('dialog[open] button[type="submit"]');if(!sub)return;sub.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:window.__tapPt.x,clientY:window.__tapPt.y}))})()`);
    await sleep(250);
    const r3StillOpen = await w.dialogOpen();
    const r3PollStillOpen = (await w.call('poll.list')).polls.find(p => p.poll_id === r3OpenPoll.poll_id)?.status === 'open';
    await w.click('Cancel');
    check('double tap on Close poll does not confirm newly opened dialog', r3StillOpen && r3PollStillOpen, `dialog=${r3StillOpen} pollOpen=${r3PollStillOpen}`);
  }

  // R4-1a: Preferences stale_version updates untouched muted_tags & preserves user's HUD font on 2nd save
  {
    const basePrefs = (await w.call('preferences.get')).preferences;
    await w.go('/recommended');
    await w.click('Preferences');
    await w.type('min_hud_font_pt', '16');
    const addedMuted = [...new Set([...(basePrefs.muted_tags || []), 'cozy_r4'])];
    const extPrefRes = await w.write('preferences.update', { muted_tags: addedMuted });
    if (extPrefRes.status !== 'committed') throw Error('external preferences.update failed: ' + JSON.stringify(extPrefRes));
    await w.click('Save preferences');
    const errTxt = await w.formError();
    const mutedFieldNow = await w.ev(`document.querySelector('dialog [data-field="muted_tags"]').value`);
    const fontFieldNow = await w.ev(`document.querySelector('dialog [data-field="min_hud_font_pt"]').value`);
    await w.click('Save preferences');
    const afterPrefs = (await w.call('preferences.get')).preferences;
    check('Preferences stale_version refreshes untouched muted tags and 2nd save keeps both edits',
      /Library changed in another session/.test(errTxt) &&
      /cozy r4/i.test(mutedFieldNow) &&
      fontFieldNow === '16' &&
      !await w.dialogOpen() &&
      afterPrefs.min_hud_font_pt === 16 &&
      (afterPrefs.muted_tags || []).includes('cozy_r4'),
      JSON.stringify({ errTxt, mutedFieldNow, fontFieldNow, afterPrefs }));
  }

  // R4-1b: Shelf stale_version refreshes untouched rating & page; Cancel + reopen shows new rating and preserves it on save
  {
    await w.go('/games/game-celeste');
    const beforeSh = (await w.call('shelf.list')).shelves.find(s => s.game_id === 'game-celeste');
    await w.click('Log hours / update shelf');
    await w.type('note', 'Local note before rating change');
    const extShRes = await w.write('shelf.upsert', {
      game_id: 'game-celeste',
      status: beforeSh.status,
      owned_platforms: beforeSh.owned_platforms,
      hours_logged: beforeSh.hours_logged,
      rating: 9.5,
      drop_reasons: beforeSh.drop_reasons || [],
      note: beforeSh.note || '',
    });
    if (extShRes.status !== 'committed') throw Error('external shelf.upsert failed: ' + JSON.stringify(extShRes));
    await w.click('Save shelf entry');
    const errTxt = await w.formError();
    const ratingInDialog = await w.ev(`document.querySelector('dialog [data-field="rating"]').value`);
    const pageAfterRefusal = await w.text('.shelf-box');
    await w.click('Cancel');
    await w.click('Log hours / update shelf');
    const ratingOnReopen = await w.ev(`document.querySelector('dialog [data-field="rating"]').value`);
    await w.type('note', 'Saved after reopen');
    await w.click('Save shelf entry');
    const afterSh = (await w.call('shelf.list')).shelves.find(s => s.game_id === 'game-celeste');
    check('Shelf stale_version refreshes page and untouched rating, and Cancel + reopen keeps new rating',
      /Library changed in another session/.test(errTxt) &&
      ratingInDialog === '9.5' &&
      /9\.5\s*\/\s*10/.test(pageAfterRefusal) &&
      ratingOnReopen === '9.5' &&
      !await w.dialogOpen() &&
      afterSh.rating === 9.5 &&
      afterSh.note === 'Saved after reopen',
      JSON.stringify({ errTxt, ratingInDialog, ratingOnReopen, afterRating: afterSh.rating, afterNote: afterSh.note }));
  }

  // R4-1c: Poll Edit stale_version refreshes untouched title & page; Cancel + reopen opens with new title
  {
    const openPoll = (await w.call('poll.list')).polls.find(p => p.status === 'open' && !p.voting_expired);
    if (openPoll) {
      await w.go('/polls/' + encodeURIComponent(openPoll.poll_id));
      await w.click('Edit poll');
      await w.type('max_session_minutes', '75');
      const extPollRes = await w.write('poll.update', {
        poll_id: openPoll.poll_id,
        title: 'Renamed Outside Poll R4',
        candidate_game_ids: openPoll.candidate_game_ids,
        invited_friend_ids: openPoll.invited_friend_ids,
        max_session_minutes: openPoll.max_session_minutes ?? null,
      });
      if (extPollRes.status !== 'committed') throw Error('external poll.update failed: ' + JSON.stringify(extPollRes));
      await w.click('Save poll changes');
      const errTxt = await w.formError();
      const titleInDialog = await w.ev(`document.querySelector('dialog [data-field="title"]').value`);
      const pageAfterRefusal = await w.text();
      await w.click('Cancel');
      await w.click('Edit poll');
      const titleOnReopen = await w.ev(`document.querySelector('dialog [data-field="title"]').value`);
      await w.type('max_session_minutes', '75');
      await w.click('Save poll changes');
      const afterPoll = (await w.call('poll.list')).polls.find(p => p.poll_id === openPoll.poll_id);
      check('Poll Edit stale_version refreshes page and untouched title, and Cancel + reopen keeps new title',
        /Library changed in another session/.test(errTxt) &&
        titleInDialog === 'Renamed Outside Poll R4' &&
        pageAfterRefusal.includes('Renamed Outside Poll R4') &&
        titleOnReopen === 'Renamed Outside Poll R4' &&
        !await w.dialogOpen() &&
        afterPoll.title === 'Renamed Outside Poll R4' &&
        afterPoll.max_session_minutes === 75,
        JSON.stringify({ errTxt, titleInDialog, titleOnReopen, afterTitle: afterPoll.title, afterMax: afterPoll.max_session_minutes }));
    }
  }

  // R3-5: Offline navigation to a game shows connection error, never "Game not found" or "Failed to fetch".
  await w.ev(`(()=>{window.__origFetch=window.fetch;window.fetch=()=>Promise.reject(new TypeError('Failed to fetch'))})()`);
  await w.ev(`document.querySelector('a[href="/library"]')?.click()`); await sleep(200);
  await w.ev(`(()=>{history.pushState({},'','/games/game-hades-ii');dispatchEvent(new PopStateEvent('popstate'))})()`); await sleep(300);
  const r3OffTxt = await w.text();
  await w.ev(`(()=>{if(window.__origFetch){window.fetch=window.__origFetch;delete window.__origFetch}})()`);
  check('offline game page shows plain connection error, never "Game not found" or "Failed to fetch"', /Cannot connect to QuestShelf/.test(r3OffTxt) && !/Game not found|Failed to fetch/i.test(r3OffTxt), r3OffTxt.slice(0, 140).replace(/\n+/g, ' | '));

  await w.go('/recommended?platform=unknown');
  check('a page that cannot be loaded says so and leads back', /This page could not be shown/.test(await w.text()) && /Back to Home/.test(await w.text()), (await w.text()).replace(/\n+/g, ' | '));
  await phonePages(w, 'default', ['/', '/library', '/journal', '/polls', '/recommended', '/games/game-celeste']);
  check('default: no page errors', w.errors.length === 0, w.errors.slice(0, 2).join(' / '));
}

async function evalSeed(w) {
  await covers(w, 'eval: Recommended, my backlog', '/recommended', '.rec-card');
  await covers(w, 'eval: Recommended, full catalog', '/recommended?pool=catalog', '.rec-card');
  await covers(w, 'eval: poll candidates', '/polls', '.cand-card');
  const { excluded } = await w.call('recommend.rank', { pool: 'catalog', limit: 12, include_excluded: true });
  await w.go('/recommended?pool=catalog');
  const first = (await w.ev(excludedOnPage)).length;
  await w.click('Show all ' + excluded.length + ' excluded games');
  check('every excluded game can be shown', first === 20 && same(await w.ev(excludedOnPage), excluded.map(e => e.title)), first + ' at first, then ' + excluded.length);

  const wanted = (await w.call('shelf.list')).shelves.reduce((n, s) => n + s.play_history.length, 0);
  const rows = `document.querySelectorAll('.journal-row').length`;
  await w.go('/journal');
  const start60 = await w.ev(rows), says = await w.text('.section-bar small');
  while (await w.ev(`[...document.querySelectorAll('main button')].some(b=>b.innerText==='Show older entries'&&b.getClientRects().length)`)) await w.click('Show older entries');
  check('the play log says how much it shows and older entries can be opened', start60 === 60 && says.includes('60 of ' + wanted) && await w.ev(rows) === wanted, says + ' Then ' + await w.ev(rows));
  check('older entries show their covers', await w.ev(`[...document.querySelectorAll('.journal-thumb')].filter(e=>!e.querySelector('img')).length`) === 0);
  // R3-4: Opening a late row after "Show older entries" and pressing Back restores expanded rows and scroll position.
  await w.ev(`window.scrollTo(0, 2400)`); await sleep(150);
  await w.ev(`document.querySelectorAll('.journal-row a.journal-row-title')[100]?.click()`); await sleep(500);
  await w.ev(`history.back()`); await sleep(500);
  const r3BackRows = await w.ev(rows), r3BackY = await w.ev('Math.round(window.scrollY)');
  check('Play Log Back restores expanded older entries and scroll position', r3BackRows === wanted && r3BackY >= 1500, `rows=${r3BackRows}/${wanted} y=${r3BackY}`);

  const found = () => w.ev(`Number(document.querySelector('.status-row span').innerText.match(/\\d+/)[0])`);
  const all = (await w.call('catalog.search')).items;
  await w.go('/library?q=first%20person');
  check('a tag can be searched the way the page writes it', await found() >= all.filter(g => g.tags.includes('first_person')).length, await found() + ' games');
  const differ = [];
  for (const [status, platform] of [['backlog', 'ps5'], ['playing', 'pc'], ['completed', 'switch'], ['dropped', 'handheld']]) {
    const n = (await w.call('catalog.search', { shelf_status: status, platform })).items.length;
    await w.go('/library?status=' + status + '&platform=' + platform);
    if (await found() !== n) differ.push(status + ' ' + platform + ': page ' + await found() + ', tool ' + n);
  }
  check('shelf and platform filters together find as many games as the Agent tool', differ.length === 0, differ.join('; ') || '4 combinations');

  // R5 M1: Sharp landscape hero banner at 1280px (Killing Floor 3) + transient offline header recovery
  await w.go('/games/game-killing-floor-3-1430190');
  await sleep(350);
  const kfDesk = await w.ev(`(()=>{const i=document.querySelector('.game-backdrop img');return i?{w:i.naturalWidth,h:i.naturalHeight,rw:Math.round(i.getBoundingClientRect().width),rh:Math.round(i.getBoundingClientRect().height)}:null})()`);
  check('R5 M1: game detail header uses sharp wide landscape artwork at 1280px', Boolean(kfDesk) && kfDesk.w > kfDesk.h && kfDesk.w >= 800, JSON.stringify(kfDesk));
  await w.shot('08-desktop-killing-floor-3-sharp-hero');
  await w.ev(`(()=>{window.__origHdrFetch=window.fetch;window.fetch=(u,...a)=>String(u).includes('/headers/')?Promise.reject(new TypeError('offline header')):window.__origHdrFetch(u,...a)})()`);
  await w.ev(`(()=>{history.pushState({},'','/games/game-diablo-iv-2344520');dispatchEvent(new PopStateEvent('popstate'))})()`);
  await sleep(250); await w.ready();
  const hdrWhileOffline = await w.ev(`Boolean(document.querySelector('.game-backdrop img'))`);
  await w.ev(`(()=>{if(window.__origHdrFetch){window.fetch=window.__origHdrFetch;delete window.__origHdrFetch}})()`);
  await w.click('Refresh');
  await sleep(350); await w.ready();
  const hdrAfterRecover = await w.ev(`(()=>{const i=document.querySelector('.game-backdrop img');return i?{w:i.naturalWidth,h:i.naturalHeight}:null})()`);
  check('R5 M1: transient header fetch failure is not cached and recovers on Refresh', !hdrWhileOffline && Boolean(hdrAfterRecover) && hdrAfterRecover.w >= 800 && hdrAfterRecover.w > hdrAfterRecover.h, `offline=${hdrWhileOffline} recovered=${JSON.stringify(hdrAfterRecover)}`);

  // R5 M2: Incremental Show 60 more + Back restoration, Show all 260, sort (title/release/hours), and trademark/apostrophe-insensitive search
  await w.go('/library');
  const libStart = await w.ev(`document.querySelectorAll('#library-grid .cover-card').length`);
  await w.click('Show 60 more');
  const lib120 = await w.ev(`document.querySelectorAll('#library-grid .cover-card').length`);
  await w.ev(`window.scrollTo(0, 1800)`); await sleep(200);
  await w.ev(`document.querySelectorAll('#library-grid .cover-card')[75]?.click()`); await sleep(350); await w.ready();
  await w.ev(`history.back()`); await sleep(350); await w.ready();
  const libBackCount = await w.ev(`document.querySelectorAll('#library-grid .cover-card').length`);
  const libBackY = await w.ev(`Math.round(window.scrollY)`);
  check('R5 M2: Show 60 more expands library and Back restores expanded count and scroll position', libStart === 60 && lib120 === 120 && libBackCount === 120 && libBackY >= 1000, `${libStart}->${lib120}, back=${libBackCount} y=${libBackY}`);
  await w.click('Show all 260 games');
  const libAll = await w.ev(`document.querySelectorAll('#library-grid .cover-card').length`);
  check('R5 M2: full library reaches all 260 games via pagination/Show all', libStart === 60 && libAll === 260, `${libStart} -> ${libAll}`);
  await w.ev(`(()=>{const s=document.querySelector('select[aria-label="Sort games"]');s.value='title';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(250);
  const firstAlphaTitle = await w.ev(`document.querySelector('#library-grid .cover-card-title')?.innerText || ''`);
  const expectedFirstAlpha = all.slice().sort((a, b) => a.title.localeCompare(b.title))[0].title;
  await w.ev(`(()=>{const s=document.querySelector('select[aria-label="Sort games"]');s.value='release';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(250);
  const firstRelTitle = await w.ev(`document.querySelector('#library-grid .cover-card-title')?.innerText || ''`);
  const expectedNewestRel = all.slice().sort((a, b) => Date.parse(b.provenance?.release_date_iso || b.provenance?.release_date || b.updated_at || 0) - Date.parse(a.provenance?.release_date_iso || a.provenance?.release_date || a.updated_at || 0) || a.title.localeCompare(b.title))[0].title;
  await w.ev(`(()=>{const s=document.querySelector('select[aria-label="Sort games"]');s.value='hours';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(250);
  const firstHrsTitle = await w.ev(`document.querySelector('#library-grid .cover-card-title')?.innerText || ''`);
  const expectedShortestTitle = all.slice().sort((a, b) => (a.playtime_hours?.main ?? 999) - (b.playtime_hours?.main ?? 999) || a.title.localeCompare(b.title))[0].title;
  check('R5 M2: library sort by title, release date, and shortest playtime reorders catalog deterministically',
    firstAlphaTitle === expectedFirstAlpha && firstRelTitle === expectedNewestRel && firstHrsTitle === expectedShortestTitle,
    `title=${firstAlphaTitle} rel=${firstRelTitle} shortest=${firstHrsTitle}`);
  const searchMisses = [];
  for (const [qStr, expectSub] of [['Diablo IV', 'Diablo'], ['The Last of Us Part II', 'Last of Us'], ["Assassin's Creed Shadows", 'Shadows'], ['Baldurs Gate', "Baldur's Gate"]]) {
    await w.go('/library?q=' + encodeURIComponent(qStr));
    const titles = await w.ev(`[...document.querySelectorAll('#library-grid .cover-card-title')].map(e=>e.innerText)`);
    if (!titles.some(t => t.toLowerCase().includes(expectSub.toLowerCase()))) searchMisses.push(qStr + ' -> ' + JSON.stringify(titles));
  }
  check('R5 M2: library search ignores trademark signs and apostrophes', searchMisses.length === 0, searchMisses.join('; ') || '4/4 matched');

  // R5 M3: Checkboxes replace all 6 <select multiple> lists (incl. Preferences & empty owned_platforms validation)
  await w.go('/polls');
  const anyMultiBefore = await w.ev(`document.querySelectorAll('select[multiple]').length`);
  await w.click('Preferences');
  const multiInPrefsDlg = await w.ev(`document.querySelectorAll('dialog[open] select[multiple]').length`);
  const prefCheckCount = await w.ev(`document.querySelectorAll('dialog[open] [data-field="preferred_platforms"] input[type=checkbox], dialog[open] [data-field="avoid_reasons"] input[type=checkbox]').length`);
  await w.click('Cancel');
  await w.click('New game-night poll');
  const multiInPollDlg = await w.ev(`document.querySelectorAll('dialog[open] select[multiple]').length`);
  const friendBoxes = await w.ev(`document.querySelectorAll('dialog[open] [data-field="invited_friend_ids"] input[type=checkbox]').length`);
  await w.ev(`const bs=document.querySelectorAll('dialog[open] [data-field="invited_friend_ids"] input[type=checkbox]');bs[0].click();bs[1].click();`);
  const twoFriendsChecked = await w.picked('invited_friend_ids');
  const stsInCoop = await w.ev(`[...document.querySelectorAll('dialog[open] .check-row span')].some(s=>s.innerText.includes('Slay the Spire 2'))`);
  const nineKingsInCoop = await w.ev(`[...document.querySelectorAll('dialog[open] .check-row span')].some(s=>s.innerText.includes('9 Kings'))`);
  await w.click('Cancel');
  await w.go('/games/game-final-fantasy-vii-rebirth-2909400');
  await w.click('Log hours / update shelf');
  const multiInShelfDlg = await w.ev(`document.querySelectorAll('dialog[open] select[multiple]').length`);
  const ffPlats = await w.ev(`[...document.querySelectorAll('dialog[open] [data-field="owned_platforms"] input[type=checkbox]')].map(b=>b.value)`);
  await w.ev(`document.querySelector('dialog[open] [data-field="owned_platforms"] input[value="ps5"]')?.click()`);
  const ffPicked = await w.picked('owned_platforms');
  // Uncheck all owned_platforms checkboxes and verify clear client validation error keeps dialog open
  await w.ev(`for(const b of document.querySelectorAll('dialog[open] [data-field="owned_platforms"] input[type=checkbox]:checked'))b.click()`);
  await w.click('Save shelf entry');
  const emptyPlatErr = await w.formError();
  const emptyPlatStillOpen = await w.dialogOpen();
  await w.click('Cancel');
  check('R5 M3: dialogs use checkboxes (0 select[multiple]), single clicks add cleanly, and empty owned_platforms shows validation error',
    anyMultiBefore === 0 && multiInPrefsDlg === 0 && prefCheckCount >= 6 && multiInPollDlg === 0 && multiInShelfDlg === 0 && friendBoxes >= 2 && twoFriendsChecked.length === 2 && ffPlats.includes('ps5') && ffPicked.includes('pc') && ffPicked.includes('ps5') && emptyPlatStillOpen && /platform/i.test(emptyPlatErr),
    `friends=${JSON.stringify(twoFriendsChecked)} ffPicked=${JSON.stringify(ffPicked)} emptyErr=${emptyPlatErr}`);

  // R5 M5: Verified consoles, online-required status, local co-op offline_ok, release dates, and co-op accuracy
  await w.go('/games/game-diablo-iv-2344520');
  const diabloText = await w.text();
  await w.go('/games/game-split-fiction');
  const splitText = await w.text();
  await w.go('/games/game-microsoft-flight-simulator-2020-40th-anniversary-1250410');
  const msfsText = await w.text();
  check('R5 M5: Diablo IV Online required/Oct 17 2023/PS5, Split Fiction offline playable, MSFS 2020 Aug 18 2020, Slay the Spire 2 co-op & 9 Kings non-co-op',
    diabloText.includes('Online required') && diabloText.includes('Oct 17, 2023') && diabloText.includes('PS5') && !splitText.includes('Online required') && msfsText.includes('Aug 18, 2020') && stsInCoop && !nineKingsInCoop,
    `stsInCoop=${stsInCoop} nineKingsInCoop=${nineKingsInCoop}`);

  // R5 M1 & M4 on narrow mobile (390x844) and tablet (768x1024)
  await w.size(390, 844);
  await w.go('/games/game-killing-floor-3-1430190');
  await sleep(350);
  const mobGameRects = await w.ev(`(()=>{const h=document.querySelector('.game-title').getBoundingClientRect();const b=[...document.querySelectorAll('.game-poster-actions button')].find(x=>x.innerText.includes('Log hours')).getBoundingClientRect();return {titleTop:Math.round(h.top),titleBottom:Math.round(h.bottom),btnTop:Math.round(b.top),btnBottom:Math.round(b.bottom),sw:document.documentElement.scrollWidth}})()`);
  check('R5 M1: at 390px phone, game title and Log hours button fit on the first screen with 0px overflow',
    mobGameRects.titleTop >= 0 && mobGameRects.titleBottom < 650 && mobGameRects.btnBottom < 750 && mobGameRects.sw <= 390,
    JSON.stringify(mobGameRects));
  await w.shot('09-mobile-390-killing-floor-3-first-screen');

  await w.go('/polls');
  await w.ev(`document.querySelectorAll('.poll-list-item')[2]?.click()`);
  await sleep(150); await w.ready(); await sleep(200);
  const pollMobRect = await w.ev(`(()=>{const h=document.querySelector('.site-header, header')?.getBoundingClientRect().height||0;const p=document.querySelector('[data-active-poll-id]');const r=p?p.getBoundingClientRect():null;const imgs=[...document.querySelectorAll('.cand-card .cover-img-wrap img')].filter(i=>i.naturalWidth>0).length;const cards=document.querySelectorAll('.cand-card').length;return r?{top:Math.round(r.top),headerH:Math.round(h),bottom:Math.round(r.bottom),y:Math.round(window.scrollY),sw:document.documentElement.scrollWidth,imgs,cards}:null})()`);
  check('R5 M4: tapping a poll at 390px brings the chosen poll title cleanly below the sticky header with loaded covers',
    Boolean(pollMobRect) && pollMobRect.top >= pollMobRect.headerH && pollMobRect.top <= pollMobRect.headerH + 36 && pollMobRect.sw <= 390 && pollMobRect.imgs === pollMobRect.cards && pollMobRect.cards > 0,
    JSON.stringify(pollMobRect));
  await w.shot('10-mobile-390-poll-selected-in-view');

  // Verify ↑ All polls jumps back to poll list AND Refresh keeps scroll position (no yank back to poll card), and Back preserves scroll
  await w.ev(`document.querySelector('.mobile-back-polls')?.click()`);
  await sleep(600);
  const yAfterAllPolls = await w.ev(`Math.round(window.scrollY)`);
  await w.click('Refresh');
  await sleep(250); await w.ready();
  const yAfterRefresh = await w.ev(`Math.round(window.scrollY)`);
  await w.ev(`window.scrollTo(0, 2200)`); await sleep(350);
  await w.ev(`document.querySelector('a[href="/library"]')?.click()`); await sleep(300); await w.ready();
  await w.ev(`history.back()`); await sleep(350); await w.ready();
  const yAfterBack = await w.ev(`Math.round(window.scrollY)`);
  check('R5 M4: ↑ All polls returns to list and Refresh/Back preserve scroll position without re-scrolling to poll card',
    yAfterAllPolls < 400 && yAfterRefresh < 400 && yAfterBack >= 1800,
    `allPolls=${yAfterAllPolls} refresh=${yAfterRefresh} back=${yAfterBack}`);

  await w.size(768, 1024);
  await w.go('/polls');
  await w.ev(`document.querySelectorAll('.poll-list-item')[2]?.click()`);
  await sleep(150); await w.ready(); await sleep(200);
  const pollTabRect = await w.ev(`(()=>{const h=document.querySelector('.site-header, header')?.getBoundingClientRect().height||0;const p=document.querySelector('[data-active-poll-id]');const r=p?p.getBoundingClientRect():null;return r?{top:Math.round(r.top),headerH:Math.round(h),y:Math.round(window.scrollY),sw:document.documentElement.scrollWidth}:null})()`);
  check('R5 M4: tapping a poll at 768px brings the chosen poll title cleanly below the sticky header',
    Boolean(pollTabRect) && pollTabRect.top >= pollTabRect.headerH && pollTabRect.top <= pollTabRect.headerH + 36 && pollTabRect.sw <= 768,
    JSON.stringify(pollTabRect));
  await w.size(1280, 900);

  await phonePages(w, 'eval', ['/', '/library', '/journal', '/polls', '/recommended?pool=catalog', '/games/game-celeste']);
  check('eval: no page errors', w.errors.length === 0, w.errors.slice(0, 2).join(' / '));
}

(async () => {
  for (const [seed, steps] of [['default', defaultSeed], ['eval', evalSeed]]) {
    const w = await openApp(seed);
    try { await steps(w); } finally { await w.close(); }
  }
  const failed = results.filter(r => !r.ok).length;
  fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify({ tested_at: new Date().toISOString(), checks: results }, null, 2) + '\n');
  console.log(results.length - failed + ' of ' + results.length + ' checks passed');
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
