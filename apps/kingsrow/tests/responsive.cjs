#!/usr/bin/env node
'use strict';
// The main pages at narrower windows, on the delivery seed: at 1280, 1024, 900, 768 and 390 px wide,
// no page may be wider than the window, a board must lie wholly inside it, and on a Swiss page the
// standings and the Join button must be in view. Writes a table and pictures at 768 and 390 px to
// evidence/responsive/. Needs this checkout's runtime, `npm ci` and Playwright's Chromium at the root.
//   node apps/kingsrow/tests/responsive.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..');
const RUNTIME = process.env.PALE_RUNTIME_ROOT || path.join(REPO, 'runtime');
const {start} = require(path.join(RUNTIME, 'web/server.cjs'));
const {Client} = require(path.join(RUNTIME, 'client.cjs'));
const {prepare} = require(path.join(RUNTIME, 'prepare.cjs'));
const {chromium} = require(path.join(REPO, 'node_modules/playwright'));

const OUT = path.join(APP, 'evidence/responsive');
const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/seed.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/clock.json'), 'utf8')).virtual_now;
const binding = require('../fixtures/binding.json');
const WIDTHS = [[1280, 800], [1024, 768], [900, 800], [768, 1024], [390, 844]];
const SHOTS = new Set([768, 390]);

(async () => {
  const prepared = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingsrow-responsive-')), run = 'gui-responsive';
  let host, browser, infra, agent;
  try {
    host = await start({app: 'kingsrow', registry: prepared.registry, run, stateDir, profile: 'sandbox'});
    infra = new Client('kingsrow', 'infra', run, stateDir, 'kingsrow-responsive', {registry: prepared.registry});
    agent = new Client('kingsrow', 'agent', run, stateDir, 'kingsrow-responsive-check', {registry: prepared.registry});
    await infra.initialize(); await agent.initialize();
    const snap = await infra.call('env.snapshot', {});
    assert.equal((await infra.call('env.load_seed', {expected_version: snap.version, data: seed, binding, virtual_now: clock, request_id: 'responsive-load'})).status, 'ready');
    // A Swiss event Daniela can join at the seed's clock, so that the Join button is on the page.
    const upcoming = (await agent.call('kingsrow.swiss.list', {status: 'created', limit: 20})).swiss;
    let joinable = null;
    for (const s of upcoming) if ((await agent.call('kingsrow.swiss.get', {swiss_id: s.id})).swiss.can_join) { joinable = s.id; break; }
    assert.ok(joinable, 'no joinable Swiss event at the seed clock');
    const PAGES = [
      ['home', '/'], ['game', '/game/g-marek-09'], ['old-swiss-game', '/game/sw-rapid-250102-r1-8'], ['analysis', '/analysis?game=sw-rapid-260101-r5-3&ply=23'],
      ['puzzle', '/training'], ['study', '/study/st-rapid'], ['profile', '/@/p-marek'], ['my-games', '/@/p-daniela/games'],
      ['swiss-join', '/swiss/' + joinable], ['swiss-finished', '/swiss/sw-rapid-261203'], ['team', '/team/t-halsted'],
      ['challenge-new', '/challenge/new'], ['following', '/@/p-daniela/following'], ['dashboard', '/training/dashboard/30']];

    fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
    browser = await chromium.launch();
    const rows = [], errors = [];
    for (const [w, hgt] of WIDTHS) {
      const page = await browser.newPage({viewport: {width: w, height: hgt}});
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(host.accessUrl); await page.waitForSelector('#main > *');
      for (const [name, route] of PAGES) {
        await page.goto(host.url + route);
        await page.waitForSelector('#main > *', {timeout: 15000});
        await page.waitForLoadState('networkidle');
        const m = await page.evaluate(() => {
          const W = window.innerWidth, doc = document.documentElement;
          const inside = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= W + 1; };
          const board = document.querySelector('#main .board:not(.board-mini)');
          return {overflow: Math.max(0, doc.scrollWidth - W), board: inside(board), boardWidth: board ? Math.round(board.getBoundingClientRect().width) : null,
            standings: inside(document.querySelector('.standings')?.closest('.table-scroll')), join: inside([...document.querySelectorAll('.swiss-head .button')].find(b => /Join/.test(b.textContent)))};
        });
        const problems = [m.overflow > 1 ? 'page ' + m.overflow + ' px wider than the window' : null, m.board === false ? 'board outside the window' : null,
          m.standings === false ? 'standings outside the window' : null, name === 'swiss-join' && m.join !== true ? 'Join not in view' : null].filter(Boolean);
        let shot = null;
        if (SHOTS.has(w)) { shot = `${w}/${name}.jpg`; fs.mkdirSync(path.join(OUT, String(w)), {recursive: true}); await page.screenshot({path: path.join(OUT, shot), type: 'jpeg', quality: 70}); }
        rows.push({w, name, route, ...m, problems, shot});
        console.log(`${w} ${name}: ${problems.length ? problems.join('; ') : 'fits'}${m.boardWidth ? ', board ' + m.boardWidth + ' px' : ''}`);
      }
      await page.close();
    }
    let commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: REPO}).toString().trim();
    if (execFileSync('git', ['status', '--porcelain', '--', 'apps/kingsrow', ':(exclude)apps/kingsrow/evidence'], {cwd: REPO}).toString().trim()) commit += ' with uncommitted changes';
    const routeOf = name => PAGES.find(p => p[0] === name)[1];
    const cell = (w, name) => { const r = rows.find(x => x.w === w && x.name === name); const t = r.problems.length ? '**' + r.problems.join('; ') + '**' : 'fits' + (r.boardWidth ? ' (board ' + r.boardWidth + ' px)' : ''); return r.shot ? `[${t}](${r.shot})` : t; };
    fs.writeFileSync(path.join(OUT, 'README.md'), [
      '# Narrow windows', '',
      `Written by \`node apps/kingsrow/tests/responsive.cjs\` on ${new Date().toISOString().slice(0, 10)}. App commit ${commit}; Chromium ${browser.version()}; delivery seed at ${clock}. ` +
      'For each page and window width: the page is no wider than the window, a board lies wholly inside it, and on a Swiss page the standings and the Join button are in view. Pictures at 768 and 390 px are linked.', '',
      '| Page | Route | ' + WIDTHS.map(([w]) => w + ' px').join(' | ') + ' |', '| --- | --- | ' + WIDTHS.map(() => '---').join(' | ') + ' |',
      ...PAGES.map(([name]) => `| ${name} | \`${routeOf(name)}\` | ` + WIDTHS.map(([w]) => cell(w, name)).join(' | ') + ' |'), ''].join('\n'));
    const bad = rows.filter(r => r.problems.length);
    assert.deepEqual(errors, [], 'browser errors');
    assert.equal(bad.length, 0, bad.map(r => r.w + ' ' + r.name + ': ' + r.problems.join('; ')).join('\n'));
    console.log(`${rows.length} page views fit.`);
  } finally {
    await browser?.close(); await agent?.close(); await infra?.close(); await host?.close?.();
    prepared.cleanup(); fs.rmSync(stateDir, {recursive: true, force: true});
  }
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
