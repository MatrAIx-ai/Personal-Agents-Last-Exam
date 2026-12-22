'use strict';
// Two page states that tests/browser.cjs does not photograph, for the evidence index's table of error and empty states:
//   extra-01: a watch page of a video with no chapters and no transcript (ESA's "ESA’s FLEX mission reveals the secret glow of plants");
//   extra-02: the same page after Comment is clicked with an empty comment box: Kitewatch refuses it (invalid_text),
//             the message shows, and the comment count read back through the Host is unchanged;
//   step 3:   the guide item marked on search results, a watch page, an unsubscribed and a subscribed channel, and Home;
//   extra-03: Home with the ⋮ menu of a Moos-a-dee video open and in view (E1 step 2's state);
//   extra-04: Picture credits scrolled to its "Channel banners" section: each channel's banner and the picture it is a crop of.
// It starts Kitewatch the way the App README does, on Ines's evaluation dataset at the example requests' clock.
//
//   NODE_PATH=<a folder with playwright 1.56.x> node apps/kitewatch/evidence/extra-states.cjs [--out DIR] [--port N] [--chrome]
//
// It writes extra-01.jpg to extra-04.jpg and extra-states.json into DIR (default: this folder), and exits 1 unless every step matches.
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
    result.passed = creditsOk && menuOk && errors.length === 0 && after === before && (video.chapters || []).length === 0 && !result.steps[0].observed.includes('SHOWN') && marksOk;
    result.page_errors = errors;
  } finally {
    await browser.close(); host.kill(); fs.rmSync(state, {recursive: true, force: true});
  }
  fs.writeFileSync(path.join(OUT, 'extra-states.json'), JSON.stringify(result, null, 2) + '\n');
  console.log((result.passed ? 'PASS' : 'FAIL') + ': ' + result.steps.map(s => s.observed + ' | ' + s.readback).join(' || '));
  process.exitCode = result.passed ? 0 : 1;
})().catch(e => { console.error(e); process.exit(1); });
