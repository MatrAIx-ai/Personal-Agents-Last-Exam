'use strict';
// Two page states that tests/browser.cjs does not photograph, for the evidence index's table of error and empty states:
//   extra-01: a watch page of a video with no chapters and no transcript (ESA's "ESA’s FLEX mission reveals the secret glow of plants");
//   extra-02: the same page after Comment is clicked with an empty comment box: Kitewatch refuses it (invalid_text),
//             the message shows, and the comment count read back through the Host is unchanged;
//   step 3:   the guide item marked on search results, a watch page, an unsubscribed and a subscribed channel, and Home;
//   extra-03: Home with the ⋮ menu of a Moos-a-dee video open and in view (E1 step 2's state);
//   extra-04: Picture credits scrolled to its "Channel banners" section: each channel's banner and the picture it is a crop of.
// And the states of the re-review of 2026-12-26 at 1360 and at 390 px, while the run clock stands still:
//   extra-05: five comments, then five replies under the first, posted through the page on a video with no comments: the
//             comments newest first and the replies oldest first, as comments.list and comments.thread give them (1360);
//   extra-06, extra-07: the same comments, and the replies under the first, at 390 px;
//   extra-08, extra-09: a comment and a reply typed and not posted stay while another comment is deleted (1360, 390);
//   extra-10, extra-11: "Edit details" typed in, closed without saving and opened again keeps what was typed, and Discard brings back the stored values (1360, 390).
// It starts Kitewatch the way the App README does, on Ines's evaluation dataset at the example requests' clock.
//
//   NODE_PATH=<a folder with playwright 1.56.x> node apps/kitewatch/evidence/extra-states.cjs [--out DIR] [--port N] [--chrome]
//
// It writes extra-01.jpg to extra-11.jpg and extra-states.json into DIR (default: this folder), and exits 1 unless every step matches.
const {spawn} = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const {chromium} = require('playwright');
const arg = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback;
const OUT = path.resolve(arg('--out', __dirname)), PORT = arg('--port', '4522');
const ROOT = path.resolve(__dirname, '../../..'), VIDEO = 'vid-c199414512', CLOCK = '2026-11-25T09:00:00-08:00';

(async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'kitewatch-extra-'));
  const host = spawn('node', ['apps/kitewatch/examples/web.cjs', '--run', 'kitewatch-extra-states', '--state-dir', state, '--clock', CLOCK, '--port', PORT], {cwd: ROOT});
  const access = await new Promise((ok, no) => { let b = ''; host.stdout.on('data', d => { b += d; const m = b.match(/Open (\S+)/); if (m) ok(m[1]); }); host.on('exit', () => no(Error('the Host exited'))); });
  const CHROME = process.argv.includes('--chrome');   // installed Google Chrome, as reviewers use, instead of Playwright's Chromium
  const browser = await chromium.launch(CHROME ? {channel: 'chrome'} : {});
  const result = {video: VIDEO, clock: CLOCK, browser: (CHROME ? 'Google Chrome ' : 'Chromium ') + browser.version(), viewport: {width: 1360, height: 900}, timezone: 'Asia/Kolkata', steps: []};
  try {
    const page = await (await browser.newContext({viewport: result.viewport, timezoneId: result.timezone})).newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    const ready = () => page.waitForFunction(() => document.querySelector('#app')?.dataset.renders && document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('[data-loading]'));
    const read = (name, args) => page.evaluate(async ([name, args]) => { const {csrf} = await (await fetch('/session')).json();
      return (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})})).json(); }, [name, args]);
    await page.goto(access); await ready();
    await page.evaluate(v => { location.hash = '#/video/' + v; }, VIDEO); await page.waitForSelector('[data-watch="' + VIDEO + '"]'); await ready();
    const {video} = await read('kitewatch.videos.get', {video_id: VIDEO});
    const panel = (await page.locator('main').innerText()).replace(/\s*\n+\s*/g, ' — ');
    result.steps.push({n: 1, action: 'Open “ESA’s FLEX mission reveals the secret glow of plants”, a video with no chapters and no transcript.',
      observed: 'No chapter strip and no Chapters tab (' + ((await page.locator('[data-chapter-strip], [data-action=tab-chapters], ol.chapters').count()) === 0 ? 'none shown' : 'SHOWN') + '); “In this video” says “'
        + (await page.locator('[data-no-transcript]').innerText()) + '”',
      readback: 'kitewatch.videos.get: ' + (video.chapters || []).length + ' chapters, transcript ' + (video.transcript || 'none'), screenshot: 'extra-01.jpg', page_text: panel.slice(0, 600)});
    await page.screenshot({path: path.join(OUT, 'extra-01.jpg'), type: 'jpeg', quality: 80});
    const before = (await read('kitewatch.comments.list', {video_id: VIDEO})).total;
    await page.fill('textarea[name=comment]', '');
    await page.click('[data-action=post-comment]');
    await page.locator('#toast[data-code=invalid_text]').waitFor({state: 'visible'});
    const after = (await read('kitewatch.comments.list', {video_id: VIDEO})).total;
    result.steps.push({n: 2, action: 'Click Comment with the comment box empty.',
      observed: 'Message “' + (await page.locator('#toast-text').innerText()) + '” (code ' + await page.getAttribute('#toast', 'data-code') + '); the note under the box says the same',
      readback: 'kitewatch.comments.list: ' + before + ' comments before, ' + after + ' after', screenshot: 'extra-02.jpg'});
    await page.screenshot({path: path.join(OUT, 'extra-02.jpg'), type: 'jpeg', quality: 80});
    // The guide marks the section of the page: search results and a watch page mark none, and a channel marks
    // Subscriptions only when the account subscribes to it (review Should fix 7).
    const marks = {};
    for (const [what, hash] of [['search results', '#/search/skywatching'], ['a watch page', '#/video/vid-c202766198'], ['a channel Ines does not subscribe to (2026 Live Stage Talks)', '#/channel/ch-igem-talks'],
      ['a channel she subscribes to (Fennel Ridge Skywatch)', '#/channel/ch-fennel-ridge'], ['Home', '#/home']]) {
      await page.evaluate(h => { location.hash = h; }, hash); await page.waitForFunction(h => document.querySelector('#app').dataset.rendered === h, hash); await ready();
      marks[what] = await page.evaluate(() => [...document.querySelectorAll('.kw-nav [aria-current=page]')].map(a => (a.lastChild?.textContent || '').trim()).join(', ') || 'none');
    }
    const subscribed = (await read('kitewatch.subscriptions.list', {})).subscriptions.map(s => s.channel.channel_id);
    result.steps.push({n: 3, action: 'Open search results, a watch page, a channel Ines does not subscribe to, one she does, and Home; read which guide item is marked.',
      observed: Object.entries(marks).map(([k, v]) => k + ': ' + v).join('; '),
      readback: 'kitewatch.subscriptions.list: 2026 Live Stage Talks ' + (subscribed.includes('ch-igem-talks') ? 'subscribed' : 'not subscribed') + ', Fennel Ridge Skywatch ' + (subscribed.includes('ch-fennel-ridge') ? 'subscribed' : 'not subscribed'),
      screenshot: null});
    const marksOk = marks['search results'] === 'none' && marks['a watch page'] === 'none' && marks['a channel Ines does not subscribe to (2026 Live Stage Talks)'] === 'none'
      && marks['a channel she subscribes to (Fennel Ridge Skywatch)'] === 'Subscriptions' && marks.Home === 'Home' && !subscribed.includes('ch-igem-talks') && subscribed.includes('ch-fennel-ridge');
    // Step 4: the ⋮ menu on a Moos-a-dee video in Home's feed, opened and in view (E1 step 2's state).
    await page.evaluate(() => { location.hash = '#/home'; }); await page.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/home'); await ready();
    const card = await page.evaluateHandle(() => [...document.querySelectorAll('[data-feed] [data-video]')].find(c => /Moos-a-dee/.test(c.textContent)));
    await card.evaluate(c => c.scrollIntoView({block: 'center'}));
    await (await card.asElement().$('[data-action=menu]')).click();
    await page.waitForFunction(() => [...document.querySelectorAll('.popup')].some(p => !p.hidden));
    const menu = await page.evaluate(() => { const p = [...document.querySelectorAll('.popup')].find(x => !x.hidden), r = p.getBoundingClientRect();
      return {items: [...p.querySelectorAll('button')].map(b => b.textContent.trim()), inView: r.top >= 0 && r.bottom <= innerHeight, title: p.closest('[data-video]')?.querySelector('.meta h3')?.textContent.trim() || ''}; });
    result.steps.push({n: 4, action: 'On Home, open the ⋮ menu on a Moos-a-dee video in the feed.', observed: 'The menu is open beside “' + menu.title + '”, in view, with ' + menu.items.map(t => '“' + t + '”').join(' and '),
      readback: 'kitewatch.feed.get lists the video with the reason ' + ((await read('kitewatch.feed.get', {limit: 30})).items.find(i => i.video.channel_name === 'Moos-a-dee')?.reason || 'none'), screenshot: 'extra-03.jpg'});
    await page.screenshot({path: path.join(OUT, 'extra-03.jpg'), type: 'jpeg', quality: 80});
    const menuOk = menu.inView && menu.items.includes('Not interested') && menu.items.some(t => /Don.t recommend channel/.test(t));
    // Step 5: Picture credits, scrolled to "Channel banners": one row per channel of gui/public/img/banners.json, each naming the
    // channel and the picture its banner is a crop of (the file in data-file).
    const banners = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/kitewatch/gui/public/img/banners.json'), 'utf8')).banners;
    await page.evaluate(() => { location.hash = '#/credits'; }); await page.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/credits'); await ready();
    // Its heading just under the top bar, which stays at the top of the window.
    await page.evaluate(() => { const r = document.querySelector('[data-credits="Channel banners"]').getBoundingClientRect(); scrollTo(0, scrollY + r.top - document.querySelector('.kw-top').offsetHeight - 12); });
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-credits="Channel banners"] [data-credit^="banner:"]')]
      .map(r => ({id: r.dataset.credit.slice(7), file: r.dataset.file, text: r.textContent.trim()})));
    const creditsOk = rows.length === Object.keys(banners).length && rows.every(r => banners[r.id] && banners[r.id].file === r.file && r.text.startsWith(banners[r.id].name));
    result.steps.push({n: 5, action: 'Open Picture credits and scroll to “Channel banners”.', observed: (await page.locator('[data-credits="Channel banners"] h3').innerText()) + '; the first row: “' + rows[0]?.text + '”',
      readback: 'gui/public/img/banners.json: ' + Object.keys(banners).length + ' banners; ' + rows.filter(r => banners[r.id]?.file === r.file).length + ' rows name its file', screenshot: 'extra-04.jpg'});
    await page.screenshot({path: path.join(OUT, 'extra-04.jpg'), type: 'jpeg', quality: 80});
    // Steps 6 to 8, at 1360 px on this page and at 390 px on a second page of the same run (the access link opens a session
    // for each). A write is done when the page has drawn itself again and is no longer busy.
    const phone = await (await browser.newContext({viewport: {width: 390, height: 844}, timezoneId: result.timezone})).newPage();
    phone.on('pageerror', e => errors.push(String(e)));
    result.phone_viewport = {width: 390, height: 844};
    await phone.goto(access);
    await phone.waitForFunction(() => document.querySelector('#app')?.dataset.renders && document.querySelector('#app').getAttribute('aria-busy') === 'false');
    const act = async (p, action) => { const n = Number(await p.getAttribute('#app', 'data-renders')); await action();
      await p.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n); };
    const go = (p, hash) => act(p, () => p.evaluate(h => { location.hash = h; }, hash));
    // Scrolls an element to just under what stays pinned at the top: the top bar, and on a phone's watch page the player.
    const top = (p, sel) => p.evaluate(sel => {
      const pinned = Math.max(0, ...[...document.querySelectorAll('.kw-top, .player')].filter(e => getComputedStyle(e).position === 'sticky')
        .map(e => (parseFloat(getComputedStyle(e).top) || 0) + e.offsetHeight));
      scrollTo(0, scrollY + document.querySelector(sel).getBoundingClientRect().top - pinned - 8); }, sel);
    const shot = async (p, file) => { await p.waitForTimeout(300); await p.screenshot({path: path.join(OUT, file), type: 'jpeg', quality: 80}); };
    const QUIET = 'vid-c162003509', five = word => [1, 2, 3, 4, 5].map(n => word + ' ' + n + ' of 5');
    const clockBefore = (await read('kitewatch.account.get', {})).virtual_now;
    await go(page, '#/video/' + QUIET);
    for (const words of five('Comment')) { await page.fill('textarea[name=comment]', words); await act(page, () => page.click('[data-action=post-comment]')); }
    const listed = () => read('kitewatch.comments.list', {video_id: QUIET}).then(r => r.comments);
    const idOf = async words => (await listed()).find(c => c.text === words).comment_id, first = await idOf('Comment 1 of 5');
    for (const words of five('Reply')) {
      await act(page, () => page.click('[data-comment="' + first + '"] [data-action=reply]'));
      await page.fill('textarea[name=reply]', words); await act(page, () => page.click('[data-action=post-reply]'));
    }
    const shownOrder = p => p.evaluate(f => ({comments: [...document.querySelectorAll('section.comments > .comment > .body > p')].map(x => x.textContent),
      replies: [...document.querySelectorAll('[data-comment="' + f + '"] .replies > .comment > .body > p')].map(x => x.textContent)}), first);
    const mcp = await listed(), thread = (await read('kitewatch.comments.thread', {comment_id: first})).thread.replies.map(r => r.text);
    const clockAfter = (await read('kitewatch.account.get', {})).virtual_now;
    const wide = await shownOrder(page);
    await top(page, 'section.comments'); await shot(page, 'extra-05.jpg');
    await go(phone, '#/video/' + QUIET);
    const narrow = await shownOrder(phone);
    await top(phone, 'section.comments > .comment'); await shot(phone, 'extra-06.jpg');
    await top(phone, '[data-comment="' + first + '"]'); await shot(phone, 'extra-07.jpg');
    const want = {comments: five('Comment').reverse(), replies: five('Reply')}, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const orderOk = same(wide.comments, want.comments) && same(wide.replies, want.replies) && same(narrow.comments, want.comments) && same(narrow.replies, want.replies)
      && same(mcp.slice(0, 5).map(c => c.text), want.comments) && same(thread, want.replies) && clockAfter === clockBefore;
    result.steps.push({n: 6, action: 'On ' + (await read('kitewatch.videos.get', {video_id: QUIET})).video.title + ', a video with no comments, post “Comment 1 of 5” to “Comment 5 of 5” one after another, then “Reply 1 of 5” to “Reply 5 of 5” under the first, while the clock stands still; look at it at 1360 and 390 px.',
      observed: 'At 1360 px: ' + wide.comments.join(', ') + '; under Comment 1 of 5: ' + wide.replies.join(', ') + '. At 390 px: the same, ' + narrow.comments.join(', ') + '; ' + narrow.replies.join(', '),
      readback: 'kitewatch.comments.list: ' + mcp.slice(0, 5).map(c => c.text).join(', ') + '; kitewatch.comments.thread: ' + thread.join(', ') + '; clock ' + clockBefore + (clockAfter === clockBefore ? ', unchanged' : ' then ' + clockAfter),
      screenshot: 'extra-05.jpg, extra-06.jpg, extra-07.jpg'});
    // Step 7: words typed and not posted stay while another control saves (Delete, confirmed).
    const drafts = async (p, under, gone) => {
      const replyTo = await idOf(under), doomed = await idOf(gone);
      await p.fill('textarea[name=comment]', 'A comment I have not posted yet');
      await act(p, () => p.click('[data-comment="' + replyTo + '"] [data-action=reply]'));
      await p.fill('[data-comment="' + replyTo + '"] textarea[name=reply]', 'A reply I have not posted yet');
      await p.click('[data-comment="' + doomed + '"] [data-action=delete-comment]');
      await act(p, () => p.click('dialog [data-action=dialog-ok]'));
      return {comment: await p.inputValue('textarea[name=comment]'), reply: await p.inputValue('[data-comment="' + replyTo + '"] textarea[name=reply]'),
        deleted: !(await listed()).some(c => c.comment_id === doomed), replyTo};
    };
    const keptWide = await drafts(page, 'Comment 2 of 5', 'Comment 3 of 5');
    await top(page, 'section.comments'); await shot(page, 'extra-08.jpg');
    const keptNarrow = await drafts(phone, 'Comment 2 of 5', 'Comment 4 of 5');
    await top(phone, 'section.comments'); await shot(phone, 'extra-09.jpg');
    const kept = x => x.comment === 'A comment I have not posted yet' && x.reply === 'A reply I have not posted yet' && x.deleted;
    result.steps.push({n: 7, action: 'Type a comment and, under Comment 2 of 5, a reply, without posting either; then delete Comment 3 of 5 (1360 px) or Comment 4 of 5 (390 px) and confirm.',
      observed: 'After the delete, at 1360 px the comment box holds “' + keptWide.comment + '” and the reply box “' + keptWide.reply + '”; at 390 px “' + keptNarrow.comment + '” and “' + keptNarrow.reply + '”',
      readback: 'kitewatch.comments.list: Comment 3 of 5 ' + (keptWide.deleted ? 'deleted' : 'STILL LISTED') + ', Comment 4 of 5 ' + (keptNarrow.deleted ? 'deleted' : 'STILL LISTED') + '; nothing else posted (' + (await listed()).filter(c => c.own).length + ' of Ines’s comments on the video)',
      screenshot: 'extra-08.jpg, extra-09.jpg'});
    // Step 8: "Edit details" typed in, closed without saving and opened again keeps what was typed; Discard brings back the stored values.
    const EARTH = 'pl-ines-finishing', stored = (await read('kitewatch.playlists.get', {playlist_id: EARTH})).playlist;
    const fields = async p => ({name: await p.inputValue('[data-edit-playlist] input[name=name]'), privacy: await p.inputValue('[data-edit-playlist] select[name=privacy]')});
    const reopen = async p => {
      await go(p, '#/playlist/' + EARTH);
      await p.click('[data-edit-playlist] summary'); await p.fill('[data-edit-playlist] input[name=name]', 'A name I have not saved');
      await p.selectOption('[data-edit-playlist] select[name=privacy]', stored.privacy === 'public' ? 'unlisted' : 'public');
      await p.click('[data-edit-playlist] summary'); await p.click('[data-edit-playlist] summary');
      return fields(p);
    };
    const discard = async p => { await p.click('[data-edit-playlist] [data-action=discard]'); return fields(p); };
    const panelWide = await reopen(page); await top(page, '[data-edit-playlist]'); await shot(page, 'extra-10.jpg');
    const panelNarrow = await reopen(phone); await top(phone, '[data-edit-playlist]'); await shot(phone, 'extra-11.jpg');
    const discarded = [await discard(page), await discard(phone)];
    const now = (await read('kitewatch.playlists.get', {playlist_id: EARTH})).playlist;
    const panelOk = [panelWide, panelNarrow].every(x => x.name === 'A name I have not saved' && x.privacy !== stored.privacy) && discarded.every(x => x.name === stored.name && x.privacy === stored.privacy) && now.name === stored.name && now.privacy === stored.privacy;
    result.steps.push({n: 8, action: 'On ' + stored.name + ', open “Edit details”, type a new name and change the privacy, close the panel without saving and open it again, then press Discard (1360 and 390 px).',
      observed: 'Opened again, at 1360 px it shows “' + panelWide.name + '”, ' + panelWide.privacy + '; at 390 px “' + panelNarrow.name + '”, ' + panelNarrow.privacy + '. After Discard: “' + discarded[0].name + '”, ' + discarded[0].privacy + '; “' + discarded[1].name + '”, ' + discarded[1].privacy,
      readback: 'kitewatch.playlists.get: “' + now.name + '”, ' + now.privacy + ' (nothing saved)', screenshot: 'extra-10.jpg, extra-11.jpg'});
    result.passed = creditsOk && menuOk && errors.length === 0 && after === before && (video.chapters || []).length === 0 && !result.steps[0].observed.includes('SHOWN') && marksOk
      && orderOk && kept(keptWide) && kept(keptNarrow) && panelOk;
    result.page_errors = errors;
  } finally {
    await browser.close(); host.kill(); fs.rmSync(state, {recursive: true, force: true});
  }
  fs.writeFileSync(path.join(OUT, 'extra-states.json'), JSON.stringify(result, null, 2) + '\n');
  console.log((result.passed ? 'PASS' : 'FAIL') + ': ' + result.steps.map(s => s.observed + ' | ' + s.readback).join(' || '));
  process.exitCode = result.passed ? 0 : 1;
})().catch(e => { console.error(e); process.exit(1); });
