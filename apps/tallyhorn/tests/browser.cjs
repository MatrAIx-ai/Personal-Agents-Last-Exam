#!/usr/bin/env node
'use strict';
// Browser acceptance for Tallyhorn's business page on the public Web Host, with the evaluation dataset. Drives the
// real controls in Chromium and checks each outcome through a separate Agent MCP client on the same run. Game events,
// injury updates, waiver runs, other managers' trade offers and answers, and time passing are applied through a
// separate Infra MCP client, the independent update path; the page itself never calls Infra. Writes an ordered,
// annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root, then
// `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/tallyhorn/tests/browser.cjs [--out DIR]
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startTallyhorn} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/tallyhorn-web'));
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const EVENTS = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/events.json'), 'utf8'));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const HIDDEN = 'g-20261201-pah-cbl', THURSDAY = 'g-20261202-rsb-pah', SATURDAY = 'g-20261205-pah-wmk', SAWBILLS_MONDAY = 'g-20261130-rsb-dun', LAST_SATURDAY = 'g-20261128-rsb-pah';
const W07 = 'lu-alder-street-w07', W06 = 'lu-alder-street-w06', OFFER = 'to-bram-1202';
const MONDAY_LATE = '2026-11-30T16:40:00-08:00', WEDNESDAY_8AM = '2026-12-02T08:00:00-08:00', WEDNESDAY_NOON = '2026-12-02T12:00:00-08:00', THURSDAY_10AM = '2026-12-03T10:00:00-08:00';
const REF = {
  scoreboard: {product: 'ESPN', page: 'NBA scoreboard for a date: each game\'s teams, score or start time and status, and its TV listing', url: 'https://www.espn.com/nba/scoreboard'},
  watchday: {product: 'ESPN', page: 'Where to Watch for a date: games by start time with the channels carrying each', url: 'https://www.espn.com/watch/schedule'},
  game: {product: 'ESPN', page: 'NBA game page with the score at the top and the box score below', url: 'https://www.espn.com/nba/boxscore'},
  team: {product: 'ESPN', page: 'NBA team schedule and standings pages', url: 'https://www.espn.com/nba/standings'},
  watch: {product: 'NBA app / NBA League Pass', page: 'Broadcaster listing on the game page, and League Pass\'s blackout guide', url: 'https://www.nba.com/watch/league-pass-stream'},
  settings: {product: 'ESPN app', page: 'Favourite teams and score-alert settings; the NBA app\'s hide-scores setting', url: null},
  myteam: {product: 'ESPN Fantasy', page: 'My Team: starters by slot, then the bench, with games, injury status and locks', url: 'https://fantasy.espn.com/basketball/team'},
  players: {product: 'ESPN Fantasy', page: 'Available players with Add and Claim', url: 'https://fantasy.espn.com/basketball/players/add'},
  claims: {product: 'ESPN Fantasy', page: 'Waiver claims in rank order', url: null},
  trades: {product: 'ESPN Fantasy / NFL Fantasy', page: 'Trade offer review (accept, reject) and proposing a trade', url: null}
};
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Tallyhorn's IDs start with their record kind (tm-, pl-, g-, v-, ch-, sv-, rg-, cl-, of-, to-, lu-, ft-, fl-, ar-, nt-, inj-,
// lg-, person-, tallyhorn-); none may appear in the page's text, labels, placeholders, options or inputs.
const ID_PATTERN = /(?<![A-Za-z0-9-])((?:tm|pl|g|v|ch|sv|rg|cl|of|to|lu|ft|fl|ar|nt|inj|lg|person|tallyhorn)-[a-z0-9]+(?:-[a-z0-9]+)*)(?![A-Za-z0-9-])/;
const ZONE_TIME = /^(?:[A-Z][a-z]{2} \d{1,2}, \d{4}, )?\d{1,2}:\d{2} (?:AM|PM) [A-Z]{2,5}$/;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true});
  const report = {
    schema: 'tallyhorn.browser-acceptance.v1', app_id: 'tallyhorn', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: 'Chromium ' + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: {ines: data('seed.json').account_id, noa: data('noa/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], visible_scan: {states: 0, times_seen: 0, hits: []}, passed: false
  };
  const hosts = [], clients = [], pages = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: visible text, labels, placeholders, tooltips, options and text inputs must hold no
  // UTC, GMT, Z-suffixed or raw ISO time and no Tallyhorn ID; every clock time carries the account zone's abbreviation,
  // and every shown <time> is in the page's one format.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const texts = [document.body.innerText];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      for (const n of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      const pageText = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) if (n.parentElement && shown(n.parentElement)) pageText.push(n.data);
      return {texts, page: pageText, times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim())};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.page.join(' ').matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! [A-Z]{2,5}\b)/g)) hit('time-without-zone', t[0]);
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  async function host(run, opts = {}) {
    const h = await startTallyhorn({run, ...opts});
    hosts.push(h);
    const agent = new Client('tallyhorn', 'agent', run, h.stateDir, 'tallyhorn-browser-independent-agent', {registry: h.registry});
    const infra = new Client('tallyhorn', 'infra', run, h.stateDir, 'tallyhorn-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    report.runs[run] = {account: opts.account || 'ines', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    const version = async () => (await infra.call('env.snapshot')).version;
    let n = 0;
    const self = {...h, agent, infra, version,
      read: async (name, args = {}) => agent.call(name, args),
      apply: async e => { const r = await infra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', 'event ' + e.event_id + ': ' + JSON.stringify(r)); return r; },
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++n)}),
      now: async () => (await infra.call('env.snapshot')).snapshot.virtual_now,
      // The week's events up to a time (those not applied yet), then the clock moves there.
      async until(to, list = EVENTS) {
        const now = Date.parse(await self.now());
        for (const e of list) if (Date.parse(e.at) > now && Date.parse(e.at) <= Date.parse(to)) await self.apply(e);
        await self.advance(to);
      }};
    return self;
  }
  async function open(h, viewport = DESKTOP) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE});
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.expected = [];
    pages.push(page);
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run: h.run, type: 'pageerror', text: e.message, expected: false}));
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up and the
  // page is no longer busy. A refused write does not re-render: the status line carries Tallyhorn's code.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, t) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), t).then(() => settled(page));
  const refused = async (page, code) => { await page.waitForSelector('#status[data-code="' + code + '"]'); await settled(page); };
  async function go(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  const reload = page => click(page, '[data-action=refresh]');
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const count = (page, sel) => page.locator(sel).count();
  // A write sent straight to the Host from the page, as a script would (the page offers no control for it).
  const direct = (page, name, args) => page.evaluate(async ({name, args}) => {
    const {csrf} = await (await fetch('/session')).json();
    const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
    return {http: x.status, body: await x.json()};
  }, {name, args});
  async function move(page, player, target) {
    const row = 'tr[data-player="' + player + '"]';
    await page.selectOption(row + ' select[name=move]', target);
    await act(page, () => page.click(row + ' [data-action=move]'));
  }
  const lineupOf = async (h, args = {}) => {
    const {lineup} = await h.read('tallyhorn.fantasy.lineup.get', args);
    return {slots: Object.fromEntries(lineup.slots.map(s => [s.slot, s.player?.name ?? null])), bench: lineup.bench.map(p => p.name)};
  };
  // The standings' PPG, Opp PPG, Diff and L10 cells for each team, computed here from a games.list read of a season's
  // finals: games without a score (hidden in the default read) are left out, as the standings' records leave them out.
  function pointCells(games) {
    const sums = new Map(), one = x => (Math.round(x * 10) / 10).toFixed(1);
    for (const g of games) if (g.status === 'final' && g.score && !g.result_withheld) for (const [s, o] of [['home', 'away'], ['away', 'home']]) {
      const id = g[s + '_team'].team_id, t = sums.get(id) || {n: 0, pf: 0, pa: 0, res: []};
      t.n++; t.pf += g.score[s]; t.pa += g.score[o]; t.res.push(g.winner_team_id === id ? 'W' : 'L'); sums.set(id, t);
    }
    return new Map([...sums].map(([id, p]) => { const d = Math.round((p.pf - p.pa) / p.n * 10) / 10, last = p.res.slice(-10);
      return [id, {n: p.n, ppg: one(p.pf / p.n), opp: one(p.pa / p.n), diff: (d > 0 ? '+' : '') + d.toFixed(1), l10: last.filter(x => x === 'W').length + '-' + last.filter(x => x === 'L').length}]; }));
  }
  const shownCells = page => page.locator('[data-team-row]').evaluateAll(xs => Object.fromEntries(xs.map(x => [x.getAttribute('data-team-row'),
    Object.fromEntries([...x.querySelectorAll('[data-col]')].map(c => [c.dataset.col, c.textContent.trim()]))])));
  const shownAccount = async h => { const {account} = await h.read('tallyhorn.account.get'); return JSON.stringify({spoilers: account.spoilers, seen: account.seen_game_ids, region: account.region}); };

  try {
    // ================= Run A: Ines Albarran at the dataset clock (Monday 30 November 2026, 12:00 Pacific) =================
    const a = await host('browser-tallyhorn-a');
    const page = await open(a);
    const acc = (await a.read('tallyhorn.account.get')).account;
    check('The access link opens a session on Scores, with the bound account holder, region and fantasy team in the header',
      /#\/scores$/.test(page.url()) && (await text(page, '.th-account')).includes(acc.owner.name) && (await text(page, '.th-account')).includes(acc.fantasy_team.name));
    const untouched = await shownAccount(a);

    // W1. Scoreboard, game page with the box score, standings, team and player pages.
    sequence('w1', 'Scores, a game page with its box score, standings, a team and a player', REF.scoreboard);
    await step(page, 'Open the access link.', 'Scores for Monday, Nov 30 (the day of the next games), each game with both teams, its start time in Pacific time, its channels and venue. '
      + 'Across the top, the scores strip shows Sunday\'s finals and Monday\'s start times; on the right, the rail shows the Herons\' record, next game and where to watch, and the three latest notices.', async () => {
      const {games} = await a.read('tallyhorn.games.list', {date: '2026-11-30', limit: 100});
      check('W1 the scoreboard shows the day\'s games from games.list, with start times in PST', (await count(page, '[data-game]')) === games.length && games.length === 2
        && (await text(page, '[data-day]')) === 'Mon, Nov 30, 2026' && (await text(page, '[data-game] [data-tip]')) === '4:00 PM PST');
      const {games: around} = await a.read('tallyhorn.games.list', {from_date: '2026-11-29', to_date: '2026-11-30', limit: 60});
      const strip = await page.locator('[data-strip-game]').evaluateAll(xs => xs.map(x => ({name: x.dataset.stripGame, text: x.innerText.replace(/\s+/g, ' ')})));
      check('W1 the scores strip shows Sunday\'s and Monday\'s games from games.list, finals with their scores and the others with their start times in PST', strip.length === around.length && around.length === 4
        && around.every((g, i) => strip[i].name === g.away_team.name + ' at ' + g.home_team.name && strip[i].text.includes(g.away_team.abbreviation) && strip[i].text.includes(g.home_team.abbreviation)
          && (g.status === 'final' ? strip[i].text.includes(String(g.score.away)) && strip[i].text.includes(String(g.score.home)) : /\d:\d\d (?:AM|PM) PST/.test(strip[i].text))));
      const {standings} = await a.read('tallyhorn.league.get'), herons = standings.teams.find(t => t.team.team_id === 'tm-herons');
      const next = (await a.read('tallyhorn.games.list', {team_id: 'tm-herons', status: ['in_progress', 'scheduled', 'rescheduled'], limit: 1})).games[0];
      const watch = (await a.read('tallyhorn.watch.options', {game_id: next.game_id})).games[0], {notices} = await a.read('tallyhorn.notices.list', {limit: 3});
      const card = page.locator('[data-rail-team="Port Alder Herons"]'), nextText = await card.locator('[data-rail-next]').innerText();
      const opponent = next.home_team.team_id === 'tm-herons' ? next.away_team.name : next.home_team.name;
      check('W1 the rail shows the Herons\' record, next game and whether Ines\'s services can show it, and the three latest notices, as the reads give them',
        (await card.locator('[data-rail-record]').innerText()).startsWith(herons.wins + '-' + herons.losses) && nextText.includes(opponent) && nextText.includes('7:00 PM PST')
        && (await card.locator('[data-rail-watch]').getAttribute('data-rail-watch')) === String(watch.watchable_with_held_services)
        && JSON.stringify(await page.locator('[data-rail-notice]').evaluateAll(xs => xs.map(x => x.dataset.railNotice))) === JSON.stringify(notices.map(n => n.kind)));
      return (await count(page, '[data-game]')) + ' games; first: ' + await text(page, '[data-game]') + ' | strip: ' + strip.map(s => s.text).join(' / ') + ' | rail: ' + await text(page, '[data-rail-team]');
    });
    await step(page, 'Click › for the next day.', 'Tuesday, Dec 1: Port Alder Herons at Calder Bay Lanterns at 7:00 PM PST on Bayline Sports and Alder Sports Network.', async () => {
      await click(page, '[data-action=next-day]');
      const card = page.locator('[data-game]', {hasText: 'Port Alder Herons'});
      check('W1 the next day lists the Herons at the Lanterns at 7:00 PM PST with both channels', (await card.innerText()).includes('7:00 PM PST') && (await card.innerText()).includes('Bayline Sports · Alder Sports Network'));
      return (await card.innerText()).replace(/\s*\n+\s*/g, ' — ');
    });
    await step(page, 'Open Saturday\'s Sawbills at Herons game page.', 'The final score at the top and both box scores below, as games.get returns them.', async () => {
      await go(page, '#/game/' + LAST_SATURDAY);
      const {game} = await a.read('tallyhorn.games.get', {game_id: LAST_SATURDAY});
      check('W1 the game page shows the final score and both box scores', (await text(page, '[data-points=home]')) === String(game.score.home) && (await text(page, '[data-points=away]')) === String(game.score.away)
        && (await count(page, '[data-box-score] tbody tr')) === game.box_score.home.lines.length + game.box_score.away.lines.length + 2);
      return 'Score ' + game.score.away + '–' + game.score.home + '; ' + (await count(page, '[data-box-score]')) + ' box scores';
    });
    sequence('w1b', 'Standings, a team page and a player page', REF.team);
    await step(page, 'Open Standings.', 'The 2026-27 table in league.get order: rank, team, W, L, Pct, GB, home, away, points per game for and against, their difference, streak and the last ten, '
      + 'with the rail on the right.', async () => {
      await click(page, '.th-nav a:has-text("Standings")');
      const {standings} = await a.read('tallyhorn.league.get');
      const shown = await page.locator('[data-team-row]').evaluateAll(xs => xs.map(x => x.getAttribute('data-team-row')));
      check('W1 the standings rows follow league.get', JSON.stringify(shown) === JSON.stringify(standings.teams.map(t => t.team.name)));
      // Points and the last ten from the season's finals as the default read gives them (a hidden game has no score there).
      const want = pointCells((await a.read('tallyhorn.games.list', {season_id: standings.season_id, status: ['final'], limit: 400})).games), cells = await shownCells(page);
      check('W1 the standings add points per game for and against, their difference and the last ten, from the visible finals of games.list',
        Object.keys(cells).length === standings.teams.length && standings.teams.every(t => { const c = cells[t.team.name], w = want.get(t.team.team_id);
          return c.ppg === w.ppg && c.opp === w.opp && c.diff === w.diff && c.l10 === w.l10 && w.n === t.wins + t.losses; }) && (await count(page, '[data-rail] [data-rail-team]')) === 1);
      return shown.slice(0, 3).join(', ') + ', …; first row: ' + await text(page, '[data-team-row]');
    });
    await step(page, 'Click the Port Alder Herons.', 'The team page with its record, schedule (results and start times, each row on one line) and roster.', async () => {
      await click(page, '[data-team-row="Port Alder Herons"] a');
      const {team} = await a.read('tallyhorn.teams.get', {team_id: 'tm-herons'});
      check('W1 the team page shows teams.get\'s record, a schedule with the running record, and an injuries list', (await text(page, '[data-team-header]')).includes(team.record.wins + '-' + team.record.losses)
        && (await count(page, '[data-team-schedule] tbody tr')) > 0 && (await count(page, '[data-team-injuries]')) === 1
        && (await page.locator('[data-team-schedule] tbody tr[data-status=final] td.num').last().innerText()) === team.record.wins + '-' + team.record.losses);
      const heights = await page.locator('[data-team-schedule] tbody tr').evaluateAll(xs => xs.map(x => x.getBoundingClientRect().height));
      const tv = await page.locator('[data-team-schedule] td[data-tv]').evaluateAll(xs => xs.map(x => [Number(x.dataset.tv), x.innerText.trim()]));
      check('W1 the schedule rows stay on one line at 1360 px, each TV list shortened to its first channel and +N', heights.length > 0 && Math.max(...heights) <= 40
        && tv.every(([n, t]) => (n <= 1 ? !/\+\d+$/.test(t) : t.endsWith('+' + (n - 1)))) && tv.some(([n]) => n > 1));
      return await text(page, '[data-team-header]') + ' | rows ' + Math.round(Math.min(...heights)) + '–' + Math.round(Math.max(...heights)) + ' px tall';
    });
    await step(page, 'Click Dario Venn in the roster.', 'His page with season averages, game log and injury report.', async () => {
      await click(page, 'a:has-text("Dario Venn")');
      const {player} = await a.read('tallyhorn.players.get', {player_id: 'pl-dario-venn'});
      check('W1 the player page shows players.get\'s season fantasy average', (await text(page, '[data-season] tbody tr')).includes(player.season.fantasy_points.toFixed(1)));
      return await text(page, '[data-season] tbody tr');
    });
    check('W1 viewing pages changed no spoiler setting and marked no game seen', await shownAccount(a) === untouched);

    // W5 (part). Waiver claims: claim a player on waivers, re-rank, cancel (with a Cancel in the dialog first).
    sequence('w5a', 'Claim a player on waivers, re-rank the claims, cancel one', REF.claims);
    await step(page, 'Open Players › On waivers; for Dayo Ashworth choose "Drop Hollis Brandvold" and click Claim.', 'The claim is made for Wednesday\'s run; claims.list shows it pending.', async () => {
      await go(page, '#/players/waivers');
      const row = 'tr[data-player="Dayo Ashworth"]';
      await page.selectOption(row + ' select[name=drop]', {label: 'Drop Hollis Brandvold'});
      await act(page, () => page.click(row + ' [data-action=claim]'));
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      check('W5 the claim for Dayo Ashworth is pending at rank 2', claims.some(c => c.add_player.name === 'Dayo Ashworth' && c.drop_player.name === 'Hollis Brandvold' && c.rank === 2));
      return await text(page, '#status');
    });
    await step(page, 'Open Claims and click "Move up" on Dayo Ashworth.', 'Dayo Ashworth is #1 and Kian Ashdown #2.', async () => {
      await click(page, '.th-nav a:has-text("Claims")');
      await click(page, '[data-claim="Dayo Ashworth"] [data-action=claim-up]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      const ranks = Object.fromEntries(claims.map(c => [c.add_player.name, c.rank]));
      check('W5 the re-ranked claims read Dayo 1, Kian 2', ranks['Dayo Ashworth'] === 1 && ranks['Kian Ashdown'] === 2 && (await page.locator('[data-claim]').first().getAttribute('data-claim')) === 'Dayo Ashworth');
      return JSON.stringify(ranks);
    });
    await step(page, 'Click "Move down" on Dayo Ashworth.', 'Kian Ashdown is #1 again and Dayo Ashworth #2.', async () => {
      await click(page, '[data-claim="Dayo Ashworth"] [data-action=claim-down]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      const ranks = Object.fromEntries(claims.map(c => [c.add_player.name, c.rank]));
      check('W5 Move down puts Dayo back at 2', ranks['Dayo Ashworth'] === 2 && ranks['Kian Ashdown'] === 1);
      return JSON.stringify(ranks);
    });
    await step(page, 'Click "Cancel claim" on Dayo Ashworth, then Cancel in the dialog.', 'Nothing changes: the claim stays pending.', async () => {
      await page.click('[data-claim="Dayo Ashworth"] [data-action=cancel-claim]'); await page.click('dialog [data-action=dialog-cancel]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      check('W5 cancelling the dialog keeps the claim', claims.some(c => c.add_player.name === 'Dayo Ashworth'));
      return 'Pending claims: ' + claims.map(c => c.add_player.name).join(', ');
    });
    await step(page, 'Click "Cancel claim" again and confirm.', 'The claim is cancelled and moves to past claims.', async () => {
      await page.click('[data-claim="Dayo Ashworth"] [data-action=cancel-claim]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {});
      check('W5 the confirmed cancel marks the claim cancelled', claims.find(c => c.add_player.name === 'Dayo Ashworth').status === 'cancelled' && (await count(page, '[data-claim="Dayo Ashworth"]')) === 0);
      return await text(page, '#status');
    });

    // E1. Example request 1, lineup before lock (Monday 4:40 pm).
    sequence('e1', 'Example 1: set this week\'s lineup before lock, starting no one listed questionable or worse', REF.myteam);
    await a.until(MONDAY_LATE);
    await step(page, 'Infra applies the 3:10 pm injury update and the Sawbills\' 4:00 pm start, and moves the clock to 4:40 pm. Open My Team.',
      'Week 7: Tobias Oyelaran in F1, listed questionable, locking at 7:30 PM PST; Ezra Kallio on the bench, locked since 4:00 PM PST with no Move control; Rafe Castellan on the bench.', async () => {
      await go(page, '#/team');
      check('E1 Tobias is questionable in F1 and not yet locked', (await count(page, 'tr[data-slot=F1][data-player="Tobias Oyelaran"] .badge[data-status=questionable]')) === 1
        && (await text(page, 'tr[data-slot=F1] [data-locked]')).includes('7:30 PM PST'));
      check('E1 Ezra is on the bench, locked since 4:00 PM PST, with no Move control', (await text(page, 'tr[data-player="Ezra Kallio"] [data-locked=true]')).includes('4:00 PM PST')
        && (await count(page, 'tr[data-player="Ezra Kallio"] select[name=move]')) === 0);
      return await text(page, 'tr[data-slot=F1]') + ' | ' + await text(page, 'tr[data-player="Ezra Kallio"]');
    });
    const before = await lineupOf(a);
    await step(page, 'For Rafe Castellan choose "F1" and click Move.', 'One lineup.set puts Rafe in F1 and moves Tobias to the bench; the other six slots stay; Ezra stays on the bench.', async () => {
      await move(page, 'Rafe Castellan', 'F1');
      const now = await lineupOf(a);
      check('E1 Rafe is in F1, Tobias on the bench, the other slots unchanged', now.slots.F1 === 'Rafe Castellan' && now.bench.includes('Tobias Oyelaran') && now.bench.includes('Ezra Kallio')
        && ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2'].every(s => now.slots[s] === before.slots[s]));
      check('E1 the page says Tobias moved to the bench', (await text(page, '#status')).includes('Tobias Oyelaran moved to the bench'));
      return await text(page, '#status');
    });
    await step(page, 'Send lineup.set putting Ezra Kallio in F1 straight to the Host (the page offers no control for a locked player).', 'Tallyhorn refuses it with player_locked; the lineup is unchanged.', async () => {
      const r = await direct(page, 'tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}, expected_version: await a.version(), request_id: 'direct-locked'});
      check('E1 moving a locked player is player_locked and changes nothing', r.body.status === 'player_locked' && (await lineupOf(a)).slots.F1 === 'Rafe Castellan');
      return 'HTTP ' + r.http + ', status ' + r.body.status;
    }, {shot: false});
    await step(page, 'Move Tobias Oyelaran into F1, then Rafe Castellan back into F1.', 'Each move is one save; the lineup ends as before, Rafe in F1.', async () => {
      await move(page, 'Tobias Oyelaran', 'F1');
      const mid = await lineupOf(a);
      await move(page, 'Rafe Castellan', 'F1');
      const end = await lineupOf(a);
      check('E1 a player moved into a slot and back leaves the lineup as it was', mid.slots.F1 === 'Tobias Oyelaran' && end.slots.F1 === 'Rafe Castellan' && end.bench.includes('Tobias Oyelaran'));
      return 'F1: ' + mid.slots.F1 + ' → ' + end.slots.F1;
    });
    await step(page, 'For Rafe Castellan choose "Bench" and click Move; then move him back into F1.', 'F1 is empty after the first save; the second puts Rafe back.', async () => {
      await move(page, 'Rafe Castellan', 'bench');
      const mid = await lineupOf(a);
      await move(page, 'Rafe Castellan', 'F1');
      check('E1 Move to the bench empties the slot and the player can go back', mid.slots.F1 === null && mid.bench.includes('Rafe Castellan') && (await lineupOf(a)).slots.F1 === 'Rafe Castellan');
      return 'F1: empty → ' + (await lineupOf(a)).slots.F1;
    });
    await step(page, 'Choose Week 6 in the week picker.', 'Week 6 is complete: its lineup shows without Move or Drop controls.', async () => {
      await act(page, () => page.selectOption('select[name=week]', '6'));
      check('E1 a complete week shows no controls', (await count(page, '[data-week-closed]')) === 1 && (await count(page, 'select[name=move]')) === 0 && (await count(page, '[data-action=drop]')) === 0);
      return await text(page, '[data-week-closed]');
    });
    await step(page, 'Reload the browser tab on the week 6 link.', 'The deep link renders the same page again.', async () => {
      await page.reload(); await after(page, 0);
      check('E1 a browser reload of a deep link renders the same route', (await page.getAttribute('#app', 'data-rendered')) === '#/team/6' && (await count(page, '[data-week-closed]')) === 1);
      return 'Route ' + await page.getAttribute('#app', 'data-rendered');
    });
    await step(page, 'Send lineup.set on the week 6 lineup straight to the Host.', 'Tallyhorn refuses it with week_closed.', async () => {
      const r = await direct(page, 'tallyhorn.fantasy.lineup.set', {id: W06, patch: {F1: 'pl-rafe-castellan'}, expected_version: await a.version(), request_id: 'direct-week6'});
      check('E1 a week 6 change is week_closed', r.body.status === 'week_closed');
      return 'status ' + r.body.status;
    }, {shot: false});

    // S1. A stale page: during a live game a score event raises the version; the open page's save is refused; Refresh recovers.
    sequence('s1', 'A stale page during a live game', null);
    await go(page, '#/team');
    await step(page, 'Infra applies a score event for the live Sawbills game. On the open page, move Anton Reyes into UTIL1.',
      'Tallyhorn refuses the stale version; the page says so and does not refresh by itself; the lineup is unchanged.', async () => {
      await a.apply({event_id: 'browser-score-rsb-dun-q1', at: '2026-11-30T16:45:00-08:00', operation: 'tallyhorn.game.score', payload: {game_id: SAWBILLS_MONDAY, score: {home: 24, away: 27}, period: 1, clock: '3:10'}});
      await page.selectOption('tr[data-player="Anton Reyes"] select[name=move]', 'UTIL1'); await page.click('tr[data-player="Anton Reyes"] [data-action=move]');
      await refused(page, 'stale_version');
      check('E1 the stale save is refused and the lineup is unchanged', (await lineupOf(a)).slots.UTIL1 === 'Silas Renner');
      return await text(page, '#status');
    });
    await step(page, 'Click Refresh, then move Anton Reyes into UTIL1 again; then move Silas Renner back into UTIL1.', 'After Refresh the move saves; the second move restores the lineup.', async () => {
      await reload(page);
      await move(page, 'Anton Reyes', 'UTIL1');
      const mid = await lineupOf(a);
      await move(page, 'Silas Renner', 'UTIL1');
      check('E1 after Refresh the save goes through', mid.slots.UTIL1 === 'Anton Reyes' && (await lineupOf(a)).slots.UTIL1 === 'Silas Renner');
      return 'UTIL1: ' + mid.slots.UTIL1 + ' → Silas Renner';
    });

    await step(page, 'Open Scores for Monday, Nov 30.', 'The live Sawbills game shows its score and period: 27–24, Q1 with 3:10 left, as games.get gives it, on its card and in the scores strip.', async () => {
      await go(page, '#/scores/2026-11-30');
      const {game} = await a.read('tallyhorn.games.get', {game_id: SAWBILLS_MONDAY}), card = page.locator('[data-game][data-status=in_progress]');
      const t = await card.innerText();
      check('W1 the live game shows its score, period and clock', game.status === 'in_progress' && t.includes(String(game.score.away)) && t.includes(String(game.score.home)) && t.includes('Q1 · 3:10 left'));
      const live = await page.locator('[data-strip-game][data-status=in_progress]').evaluateAll(xs => xs.map(x => ({name: x.dataset.stripGame, text: x.innerText.replace(/\s+/g, ' ')})));
      check('W1 the scores strip shows the live game with its score, period and clock', live.length === 1 && live[0].name === game.away_team.name + ' at ' + game.home_team.name
        && live[0].text.includes('Q1 · 3:10 left') && live[0].text.includes(String(game.score.away)) && live[0].text.includes(String(game.score.home)));
      return t.replace(/\s+/g, ' ') + ' | strip: ' + (live[0] ? live[0].text : 'none');
    });

    // W3 alerts, with S2 (a lost response) on the way.
    sequence('w3a', 'Score alerts: add (after a lost response), a duplicate, edit, delete', REF.settings);
    await go(page, '#/alerts');
    let dropped = false; const requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'tallyhorn.alerts.create') requestIds.push(body.arguments.request_id);
      if (body.name === 'tallyhorn.alerts.create' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const lanternsClose = async () => (await a.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'close_game' && x.team.name === 'Calder Bay Lanterns');
    await step(page, 'Add a "Close game" alert for the Calder Bay Lanterns within 5 points (the response is lost after Tallyhorn commits).', 'The page reports the dropped connection and that a retry cannot apply the write twice.', async () => {
      const form = '[data-alert-form=new]';
      await page.selectOption(form + ' select[name=kind]', 'close_game'); await page.selectOption(form + ' select[name=team_id]', {label: 'Calder Bay Lanterns'});
      await page.fill(form + ' input[name=margin]', '5'); await page.click(form + ' [data-action=add-alert]'); await refused(page, 'connection_lost');
      check('S2 the alert was created although the page lost the response', (await lanternsClose()).length === 1);
      return await text(page, '#status');
    });
    await step(page, 'Click "Add alert" again.', 'The same request ID is resent; Tallyhorn returns the stored result; one alert exists.', async () => {
      await act(page, () => page.click('[data-alert-form=new] [data-action=add-alert]')); await statusIs(page, 'Alert added');
      check('S2 the retry resends the same request ID and creates nothing new', requestIds.length === 2 && requestIds[0] === requestIds[1] && (await lanternsClose()).length === 1);
      return 'Request IDs equal: ' + (requestIds[0] === requestIds[1]) + '; one Lanterns close-game alert';
    });
    await page.unroute('**/api/call');
    await step(page, 'Add a second "Final score" alert for the Port Alder Herons.', 'Tallyhorn refuses it with duplicate_alert; the page says there is already one.', async () => {
      const form = '[data-alert-form=new]';
      await page.selectOption(form + ' select[name=kind]', 'game_final'); await page.selectOption(form + ' select[name=team_id]', {label: 'Port Alder Herons'});
      await page.click(form + ' [data-action=add-alert]'); await refused(page, 'duplicate_alert');
      check('W3 a second final-score alert is duplicate_alert', (await a.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_final').length === 1);
      return await text(page, '#status');
    });
    await step(page, 'Click Edit on the Lanterns close-game alert, change the margin to 4 and Save.', 'alerts.update changes the margin; the list shows "within 4 points".', async () => {
      await click(page, '[data-alert="Calder Bay Lanterns close_game"] [data-action=edit-alert]');
      await page.fill('[data-alert-form=edit] input[name=margin]', '4'); await act(page, () => page.click('[data-alert-form=edit] [data-action=save-alert]'));
      check('W3 the edited alert has margin 4', (await lanternsClose())[0].margin === 4 && (await text(page, '[data-alert="Calder Bay Lanterns close_game"]')).includes('within 4 points'));
      return await text(page, '[data-alert="Calder Bay Lanterns close_game"]');
    });
    await step(page, 'Click Delete on it, then Cancel; then Delete and confirm.', 'Cancel keeps the alert; confirming deletes it.', async () => {
      await page.click('[data-alert="Calder Bay Lanterns close_game"] [data-action=delete-alert]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await lanternsClose()).length;
      await page.click('[data-alert="Calder Bay Lanterns close_game"] [data-action=delete-alert]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      check('W3 a cancelled delete keeps the alert and a confirmed one removes it', kept === 1 && (await lanternsClose()).length === 0);
      return 'Kept after Cancel: ' + kept + '; after confirm: ' + (await lanternsClose()).length;
    });

    // E2. Example request 2, where to watch (Wednesday 8:00 am), and W2.
    sequence('e2', 'Example 2: which Herons games this week can I watch at home, and on what', REF.watch);
    await a.until(WEDNESDAY_8AM);
    const accBefore = await shownAccount(a);
    await step(page, 'Infra applies the week\'s events to Wednesday 8:00 am (Tuesday\'s games, the Sawbills game\'s postponement and move). Open the Port Alder Herons\' page.',
      'Tuesday\'s game at Calder Bay reads "Score hidden"; Thursday\'s home game against the Sawbills shows 7:00 PM PST.', async () => {
      await go(page, '#/club/tm-herons');
      const hidden = page.locator('[data-team-schedule] tr', {hasText: 'Calder Bay Lanterns'}).filter({has: page.locator('[data-score-hidden]')});
      const thursday = page.locator('[data-team-schedule] tr', {hasText: 'Thu, Dec 3'});
      check('E2 Tuesday\'s result is hidden and Thursday\'s game shows its new time', (await hidden.count()) === 1 && (await thursday.innerText()).includes('7:00 PM PST'));
      return (await thursday.innerText()).replace(/\s+/g, ' ');
    });
    await step(page, 'Open Thursday\'s game (Sawbills at Herons).', 'Rescheduled from Wednesday; Where to watch: Alder Sports Network on Alder Sports Network Direct (not held) and Broadleaf Cable; Corvane Pass blacked out in the home market; none of Ines\'s services can show it.', async () => {
      await go(page, '#/game/' + THURSDAY);
      const w = (await a.read('tallyhorn.watch.options', {game_id: THURSDAY})).games[0];
      check('E2 the panel matches watch.options: one channel, Corvane Pass blacked out, not watchable', (await count(page, '[data-channel]')) === w.available.length && (await count(page, '[data-blacked-out="Corvane Pass"]')) === 1
        && (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === 'false' && !w.watchable_with_held_services && (await text(page, '[data-game-hero]')).includes('moved from'));
      return await text(page, '[data-watch-verdict]') + ' | ' + await text(page, '[data-watch]');
    });
    await step(page, 'Choose "Calder Bay" in the Region picker.', 'The panel answers for Calder Bay: Alder Sports Network is not carried there and Corvane Pass, which Ines holds, shows the game. The account stays in Port Alder.', async () => {
      await act(page, () => page.selectOption('[data-watch] select[name=region]', {label: 'Calder Bay'}));
      const w = (await a.read('tallyhorn.watch.options', {game_id: THURSDAY, region_id: 'rg-calder-bay'})).games[0];
      check('E2 another region is answered without changing the account', (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === String(w.watchable_with_held_services)
        && (await a.read('tallyhorn.account.get')).account.region.name === 'Port Alder');
      return await text(page, '[data-watch-verdict]');
    });
    await step(page, 'Open Saturday\'s game at Westmere.', 'An Arcline Sports national exclusive: Corvane Pass blacked out everywhere; Cordline TV, which Ines holds, carries Arcline Sports, so her services can show it.', async () => {
      await go(page, '#/game/' + SATURDAY);
      check('E2 Saturday\'s exclusive is watchable on Cordline TV and Corvane Pass is blacked out', (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === 'true'
        && (await count(page, '[data-blacked-out="Corvane Pass"]')) === 1 && (await text(page, '[data-channel="Arcline Sports"]')).includes('Cordline TV · you have it'));
      return await text(page, '[data-watch-verdict]') + ' | ' + await text(page, '[data-channel="Arcline Sports"]');
    });

    await step(page, 'Open Where to watch and choose Thursday, Dec 3 in the day strip.', 'The day\'s games by start time with their channels; the Herons–Sawbills game says none of Ines\'s services can show it, as on its game page.', async () => {
      await go(page, '#/watch/2026-12-02');
      await click(page, '[data-strip-day="2026-12-03"]');
      const herons = page.locator('[data-watch-game="Rushford Sawbills at Port Alder Herons"]');
      const {games} = await a.read('tallyhorn.games.list', {date: '2026-12-03', limit: 100});
      check('E2 the Where to watch day lists the day\'s games and the Herons game is not watchable', (await count(page, '[data-watch-game]')) === games.length
        && (await herons.locator('[data-watch-verdict]').getAttribute('data-ok')) === 'false' && (await herons.innerText()).includes('7:00 PM PST'));
      return (await herons.innerText()).replace(/\s+/g, ' ');
    });

    // W3. Spoiler mode on every page.
    sequence('w3', 'Spoiler mode: Tuesday\'s Herons game stays hidden on every page until Show result', REF.settings);
    await step(page, 'Open Scores for Tuesday, Dec 1.', 'The Herons–Lanterns card reads "Score hidden"; the other game\'s final score shows. In the scores strip the same game reads "Score hidden", with no score.', async () => {
      await go(page, '#/scores/2026-12-01');
      const hiddenCard = await text(page, '[data-game][data-hidden=true]');
      check('W3 the scoreboard hides the Herons game\'s result only', (await count(page, '[data-game][data-hidden=true]')) === 1 && (await count(page, '[data-game][data-hidden=true] .pts')) === 0 && !/\b(97|103)\b/.test(hiddenCard)
        && (await count(page, '[data-game][data-status=final][data-hidden=false] .pts')) >= 2);
      const hiddenStrip = page.locator('[data-strip-game][data-strip-hidden=true]'), stripText = await hiddenStrip.first().innerText();
      check('W3 the scores strip shows the hidden game as "Score hidden" with no score, while Tuesday\'s other final shows its score', (await hiddenStrip.count()) === 1
        && (await hiddenStrip.getAttribute('data-strip-game')) === 'Port Alder Herons at Calder Bay Lanterns' && stripText.includes('Score hidden') && !/\d/.test(stripText)
        && (await count(page, '[data-strip-game][data-status=final][data-strip-hidden=false] b')) >= 2);
      return await text(page, '[data-game][data-hidden=true]') + ' | strip: ' + stripText.replace(/\s+/g, ' ');
    });
    await step(page, 'Open the hidden game.', 'Score hidden, with Show result; no box score.', async () => {
      await click(page, '[data-game][data-hidden=true] [data-action=open-game]');
      check('W3 the game page withholds the score and the box score', !/\b(97|103)\b/.test(await text(page, '[data-game-hero]')) && (await count(page, '[data-score-hidden]')) >= 1 && (await count(page, '[data-points]')) === 0 && (await count(page, '[data-box-score]')) === 0
        && (await count(page, '[data-action=show-result]')) === 1);
      return await text(page, '[data-game-hero]');
    });
    await step(page, 'Open Standings and Notices.', 'Records leave the game out; the final-score notice for it withholds the score, on the Notices page and in the rail.', async () => {
      await go(page, '#/standings');
      const banner = await count(page, '[data-spoiler-note]');
      const season = (await a.read('tallyhorn.league.get')).standings.season_id, cells = await shownCells(page);
      const [byDefault, withHidden] = [pointCells((await a.read('tallyhorn.games.list', {season_id: season, status: ['final'], limit: 400})).games),
        pointCells((await a.read('tallyhorn.games.list', {season_id: season, status: ['final'], limit: 400, include_hidden: true})).games)];
      const four = c => [c.ppg, c.opp, c.diff, c.l10].join(' ');
      check('W3 the standings\' PPG, Opp PPG, Diff and L10 for the Herons and the Lanterns leave the hidden game out (they equal the default read and differ from include_hidden)',
        [['Port Alder Herons', 'tm-herons'], ['Calder Bay Lanterns', 'tm-lanterns']].every(([name, id]) => four(cells[name]) === four(byDefault.get(id)) && four(cells[name]) !== four(withHidden.get(id))));
      const [dh, hh] = [await a.read('tallyhorn.teams.get', {team_id: 'tm-herons'}), await a.read('tallyhorn.teams.get', {team_id: 'tm-herons', include_hidden: true})];
      const {notices: latest} = await a.read('tallyhorn.notices.list', {limit: 3});
      const railRecord = await page.locator('[data-rail-team="Port Alder Herons"] [data-rail-record]').innerText(), railNotices = await page.locator('[data-rail-notice]').allInnerTexts();
      check('W3 the rail gives the Herons\' default record, says it leaves the game out, and its notices withhold the score', railRecord.startsWith(dh.team.record.wins + '-' + dh.team.record.losses)
        && !railRecord.startsWith(hh.team.record.wins + '-' + hh.team.record.losses) && (await count(page, '[data-rail-note]')) === 1 && railNotices.length === latest.length
        && latest.every((n, i) => !n.result_withheld || railNotices[i].includes('Score hidden')) && latest.some(n => n.result_withheld) && railNotices.every(t => !/\b(97|103)\b/.test(t)));
      await go(page, '#/notices');
      const hiddenNotice = page.locator('[data-notice][data-hidden=true]').first();
      check('W3 standings note the left-out game and the notice withholds the score', banner === 1 && (await hiddenNotice.innerText()).includes('Score hidden by spoiler mode') && !/\b(97|103)\b/.test(await hiddenNotice.innerText()));
      return (await hiddenNotice.innerText()).replace(/\s+/g, ' ');
    });
    await step(page, 'Open Dario Venn\'s page, the Herons\' and the Lanterns\' pages, and Matchup for week 7.',
      'Each shows the default read: the game log leaves the game out, and records, averages and fantasy points leave it out and say so (they differ from the include_hidden read).', async () => {
      const read = (n, args) => a.read(n, args), seen = [];
      await go(page, '#/player/pl-dario-venn');
      const [pd, ph] = [await read('tallyhorn.players.get', {player_id: 'pl-dario-venn'}), await read('tallyhorn.players.get', {player_id: 'pl-dario-venn', include_hidden: true})];
      const shownPts = await text(page, '[data-season] tbody tr');
      seen.push(shownPts.includes(pd.player.season.fantasy_points.toFixed(1)) && pd.player.season.fantasy_points !== ph.player.season.fantasy_points && pd.player.season.hidden_games_left_out === 1
        && (await count(page, '[data-spoiler-note]')) === 1 && !(await text(page, '[data-game-log]')).includes('Tue, Dec 1'));
      for (const team of ['tm-herons', 'tm-lanterns']) {
        await go(page, '#/club/' + team);
        const [d, h] = [await read('tallyhorn.teams.get', {team_id: team}), await read('tallyhorn.teams.get', {team_id: team, include_hidden: true})];
        const header = await text(page, '[data-team-header]');
        seen.push(header.includes(d.team.record.wins + '-' + d.team.record.losses) && d.team.record.wins + d.team.record.losses + 1 === h.team.record.wins + h.team.record.losses && (await count(page, '[data-team-header] [data-spoiler-note]')) === 1);
      }
      await go(page, '#/matchup/7');
      const [md, mh] = [await read('tallyhorn.fantasy.matchup.get', {week: 7}), await read('tallyhorn.fantasy.matchup.get', {week: 7, include_hidden: true})];
      const own = md.matchup.sides.find(s => s.own), ownHidden = mh.matchup.sides.find(s => s.own);
      seen.push((await text(page, '[data-matchup-side=own] [data-points]')) === own.points.toFixed(1) && own.points !== ownHidden.points && (await count(page, '[data-matchup-side=own] [data-spoiler-note]')) === 1);
      check('W3 the player page, both team pages and the matchup show the default read, which leaves the hidden game out', seen.every(Boolean));
      return 'Player, Herons, Lanterns, matchup: ' + seen.join(', ') + '; own matchup points ' + own.points.toFixed(1) + ' (with the hidden game ' + ownHidden.points.toFixed(1) + ')';
    });
    await step(page, 'Open Settings.', 'Spoiler mode for the Port Alder Herons is on, hiding scores since Oct 1, 2026, 9:00 AM PDT; region, services and favourites as account.get returns them.', async () => {
      await go(page, '#/settings');
      check('W3 the settings page shows the spoiler switch and its time', (await text(page, '[data-spoiler-team="Port Alder Herons"]')).includes('Hiding scores since Oct 1, 2026, 9:00 AM PDT')
        && (await page.locator('[data-services] input:checked').count()) === acc.services.length);
      check('W3 viewing these pages changed no spoiler setting and marked no game seen', await shownAccount(a) === accBefore);
      return await text(page, '[data-spoiler-team="Port Alder Herons"]');
    });

    // E3. Example request 3, trade by my rules (Wednesday noon to Thursday 10:00 am), and W5 trades.
    sequence('e3', 'Example 3: Bram\'s offer, a reply by Ines\'s rules, and Bram\'s acceptance', REF.trades);
    await a.until(WEDNESDAY_NOON);
    await step(page, 'Infra applies the 2 Dec waiver run and Bram\'s 9:00 am offer; the clock moves to noon. Open Trades.',
      'Bram\'s offer: Amari Lindqvist for Ezra Kallio and Dario Venn, with season averages, and Amari\'s unseen game left out.', async () => {
      await go(page, '#/trades');
      const card = page.locator('[data-offer=incoming]').first();
      const t = await card.innerText();
      check('E3 the incoming offer shows both sides and the left-out hidden game', t.includes('Amari Lindqvist') && t.includes('Ezra Kallio') && t.includes('Dario Venn') && t.includes('unseen game left out'));
      return t.replace(/\s+/g, ' ').slice(0, 300);
    });
    await step(page, 'Click Reject.', 'The offer is rejected (a Herons player is in it, against her rules).', async () => {
      await click(page, '[data-offer=incoming] [data-action=reject]');
      check('E3 the offer is rejected', (await a.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === OFFER).status === 'rejected');
      return await text(page, '#status');
    });
    await step(page, 'In Propose a trade choose Glass Cleaners, tick Ezra Kallio (you give) and Amari Lindqvist (you get), and click Send offer.', 'One outgoing offer, Ezra for Amari, pending.', async () => {
      await page.selectOption('[data-propose] select[name=recipient]', {label: 'Glass Cleaners (Bram Oduya)'});
      await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await page.locator('[data-propose] label', {hasText: 'Ezra Kallio'}).locator('input').check();
      await page.locator('[data-propose] label', {hasText: 'Amari Lindqvist'}).locator('input').check();
      await click(page, '[data-action=propose]');
      const mine = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers;
      check('E3 the Agent-independent read shows the pending offer Ezra for Amari', mine.length === 1 && mine[0].proposer_gives[0].name === 'Ezra Kallio' && mine[0].recipient_gives[0].name === 'Amari Lindqvist');
      return await text(page, '[data-offer=outgoing]');
    });
    await step(page, 'Infra applies Bram\'s acceptance by trade reference on Thursday at 10:00 am. Click Refresh, then open My Team.', 'The offer is completed; Amari is on Ines\'s bench, locked for week 7 (he played Tuesday).', async () => {
      await a.apply({event_id: 'browser-bram-accepts', at: THURSDAY_10AM, operation: 'tallyhorn.fantasy.trade_response',
        payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-amari-lindqvist']}, response: 'accept', note: 'Deal.'}});
      await a.advance(THURSDAY_10AM);
      await reload(page);
      const completed = await page.locator('[data-offer=outgoing][data-status=completed]', {hasText: 'Amari Lindqvist'}).filter({hasText: 'Ezra Kallio'}).count();
      await go(page, '#/team');
      check('E3 the trade completed and Amari is on the bench, locked', completed === 1 && (await count(page, 'tr[data-slot=bench][data-player="Amari Lindqvist"] [data-locked=true]')) === 1);
      return await text(page, 'tr[data-player="Amari Lindqvist"]');
    });
    sequence('w5b', 'Cancel an offer of your own', REF.trades);
    await step(page, 'On Trades propose Hollis Brandvold for a Glass Cleaners bench player; then click "Cancel offer", Cancel the dialog, and "Cancel offer" again and confirm.', 'The offer stays pending after Cancel and is cancelled after confirming.', async () => {
      await go(page, '#/trades');
      const cancelled = async () => (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing'})).offers.filter(o => o.status === 'cancelled').length, earlier = await cancelled();
      await page.locator('[data-propose] label', {hasText: 'Hollis Brandvold'}).locator('input').check();
      await page.locator('[data-propose] .checks').nth(1).locator('input').last().check();
      await click(page, '[data-action=propose]');
      await page.click('[data-offer=outgoing][data-status=pending] [data-action=cancel-offer]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.length;
      await page.click('[data-offer=outgoing][data-status=pending] [data-action=cancel-offer]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const after_ = await cancelled();
      check('W5 an own offer survives a cancelled dialog and is cancelled after confirming', kept === 1 && after_ === earlier + 1);
      return 'Pending after Cancel: ' + kept + '; cancelled offers ' + earlier + ' → ' + after_;
    });

    // W3, Show result.
    sequence('w3b', 'Show result marks the hidden game seen', REF.game);
    await step(page, 'Open Tuesday\'s hidden game and click "Show result".', 'games.mark_seen; the final score 97–103 and the box scores appear; the game is in the account\'s seen games.', async () => {
      await go(page, '#/game/' + HIDDEN);
      await click(page, '[data-action=show-result]');
      const {account} = await a.read('tallyhorn.account.get');
      check('W3 Show result marks the game seen and shows the score', account.seen_game_ids.includes(HIDDEN) && (await text(page, '[data-points=home]')) === '103' && (await text(page, '[data-points=away]')) === '97' && (await count(page, '[data-box-score]')) === 2);
      return 'Score ' + await text(page, '[data-points=away]') + '–' + await text(page, '[data-points=home]');
    });

    // W4. Players: roster_full, a cancelled and a confirmed drop, an add.
    sequence('w4', 'Add and drop players', REF.players);
    await step(page, 'Open Players (free agents) and click Add on the first player without choosing a drop.', 'The roster has 12 players: Tallyhorn refuses with roster_full and nothing changes.', async () => {
      await go(page, '#/players');
      const firstName = await page.locator('[data-available] tr[data-player]').first().getAttribute('data-player');
      await page.click('[data-available] tr[data-player] [data-action=add]'); await refused(page, 'roster_full');
      check('W4 adding a 13th player is roster_full', (await a.read('tallyhorn.fantasy.roster.get')).roster.roster_count === 12 && !(await a.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.name === firstName));
      return await text(page, '#status');
    });
    await step(page, 'On My Team click Drop on Hollis Brandvold, then Cancel; then Drop and confirm.', 'Cancel keeps him; confirming drops him onto waivers.', async () => {
      await go(page, '#/team');
      await page.click('tr[data-player="Hollis Brandvold"] [data-action=drop]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await a.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.name === 'Hollis Brandvold');
      await page.click('tr[data-player="Hollis Brandvold"] [data-action=drop]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {player} = await a.read('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'});
      check('W4 a cancelled drop keeps the player and a confirmed one puts him on waivers', kept && player.fantasy.status === 'waivers');
      return await text(page, '#status');
    });
    await step(page, 'Open Players and click Add on the first free agent.', 'He joins the roster (12 players again).', async () => {
      await go(page, '#/players');
      const name = await page.locator('[data-available] tr[data-player]').first().getAttribute('data-player');
      await click(page, '[data-available] tr[data-player] [data-action=add]');
      const {roster} = await a.read('tallyhorn.fantasy.roster.get');
      check('W4 the free agent was added', roster.roster_count === 12 && roster.players.some(p => p.name === name));
      return await text(page, '#status');
    });
    await step(page, 'Open Matchup.', 'Week 7: both teams\' starters and points from final games this week.', async () => {
      await go(page, '#/matchup');
      const {matchup} = await a.read('tallyhorn.fantasy.matchup.get');
      check('W4 the matchup shows both sides\' points', (await count(page, '[data-matchup-side]')) === 2 && (await text(page, '[data-matchup-side=own] [data-points]')) === matchup.sides.find(s => s.own).points.toFixed(1));
      return await text(page, '[data-matchup-side=own] [data-points]') + ' vs ' + await text(page, '[data-matchup-side=opponent] [data-points]');
    });

    sequence('w5c', 'Accept an offer from another manager', REF.trades);
    await step(page, 'Infra applies an offer from the Mossgate Mudlarks (a bench player for Casimir Lund) at 10:30 am. Open Trades, click Accept, then Cancel; then Accept and confirm.',
      'Cancel leaves the offer pending; confirming completes the trade, and Casimir Lund leaves the roster.', async () => {
      const mud = (await a.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-mudlarks'})).roster.players.find(p => !p.slot);
      await a.apply({event_id: 'browser-offer-mudlarks', at: '2026-12-03T10:30:00-08:00', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-mud-1203',
        proposer_team_id: 'ft-mudlarks', recipient_team_id: 'ft-alder-street', proposer_player_ids: [mud.player_id], recipient_player_ids: ['pl-casimir-lund'], expires_at: '2026-12-05T10:30:00-08:00', note: 'Bench swap?'}});
      await a.advance('2026-12-03T10:30:00-08:00');
      await go(page, '#/trades');
      await page.click('[data-offer=incoming][data-status=pending] [data-action=accept]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming', status: ['pending']})).offers.length;
      await page.click('[data-offer=incoming][data-status=pending] [data-action=accept]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {roster} = await a.read('tallyhorn.fantasy.roster.get');
      check('W5 Accept after a cancelled dialog completes the trade', kept === 1 && (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming'})).offers.find(o => o.offer_id === 'to-mud-1203').status === 'completed'
        && !roster.players.some(p => p.name === 'Casimir Lund') && roster.players.some(p => p.name === mud.name));
      return await text(page, '#status') + ' (' + mud.name + ' in, Casimir Lund out)';
    });

    // S3. Not found and an empty day.
    sequence('s3', 'Links to records that do not exist, and a day with no games', null);
    for (const [hash, what] of [['#/game/g-nope', 'game'], ['#/club/tm-nope', 'team'], ['#/player/pl-nope', 'player']]) {
      await step(page, 'Open a link to a ' + what + ' that does not exist.', 'A not-found message and a way back to Scores.', async () => {
        await go(page, hash);
        check('S3 an unknown ' + what + ' shows a not-found message', (await count(page, '[data-not-found]')) === 1);
        return await text(page, '[data-not-found]');
      }, {shot: what === 'game'});
    }
    await step(page, 'Open Scores for Wednesday, July 15, 2026 (the off-season).', 'An empty state: no games that day.', async () => {
      await go(page, '#/scores/2026-07-15');
      check('S3 an off-season day shows the empty state', (await count(page, '[data-empty]')) === 1 && (await count(page, '[data-game]')) === 0);
      return await text(page, '[data-empty]');
    });

    // M. Small screen.
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/scores/2026-12-01', 'scoreboard'], ['#/game/' + THURSDAY, 'game page with where to watch'], ['#/team', 'My Team'], ['#/team/8', 'next week\'s lineup, with Move controls'], ['#/trades', 'trades'], ['#/settings', 'settings'], ['#/standings', 'standings']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await go(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        const moveRight = await phone.evaluate(() => Math.max(0, ...[...document.querySelectorAll('select[name=move]')].map(x => x.getBoundingClientRect().right)));
        check('M the ' + what + ' fits a 390 px screen', width <= PHONE.width && moveRight <= PHONE.width && (hash !== '#/team/8' || moveRight > 0));
        return 'Document width ' + width + ' px';
      });
    }

    // ================= Run B: Noa Petrakis, international, no fantasy team =================
    sequence('n1', 'Second account: Noa, an international Lanterns fan with no fantasy team', REF.watch);
    const b = await host('browser-tallyhorn-noa', {account: 'noa'});
    const pageB = await open(b);
    await step(pageB, 'Open Noa\'s run.', 'Times in Lisbon time (WET); no fantasy sections in the header.', async () => {
      check('N the header has no fantasy sections and times read WET', (await count(pageB, '.th-nav a:has-text("My Team")')) === 0 && (await text(pageB, '[data-game] [data-tip]')).endsWith('WET'));
      const nextB = (await b.read('tallyhorn.games.list', {status: ['in_progress'], limit: 1})).games[0] || (await b.read('tallyhorn.games.list', {status: ['scheduled', 'rescheduled'], limit: 1})).games[0];
      const todayB = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Lisbon'}).format(new Date(nextB.starts_at)), dayBefore = new Date(Date.parse(todayB + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
      const aroundB = (await b.read('tallyhorn.games.list', {from_date: dayBefore, to_date: todayB, limit: 60})).games;
      const stripB = await pageB.locator('[data-strip-game]').evaluateAll(xs => xs.map(x => x.dataset.stripGame));
      check('N the scores strip shows the current day and the day before in Lisbon time, with the games games.list gives for those days', aroundB.length > 0
        && JSON.stringify(stripB) === JSON.stringify(aroundB.map(g => g.away_team.name + ' at ' + g.home_team.name))
        && JSON.stringify(await pageB.locator('[data-scores-strip] [data-scores-day]').evaluateAll(xs => xs.map(x => x.dataset.scoresDay))) === JSON.stringify([dayBefore, todayB].filter(d => aroundB.some(g => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Lisbon'}).format(new Date(g.starts_at)) === d))));
      const stripTimes = await pageB.locator('[data-scores-strip] time, [data-rail] time').allInnerTexts();
      check('N the scores strip and the rail read in WET, and the rail follows the Lanterns', stripTimes.length > 0 && stripTimes.every(t => t.endsWith('WET') || t.endsWith('WEST'))
        && (await count(pageB, '[data-rail-team="Calder Bay Lanterns"]')) === 1);
      return await text(pageB, '.th-account') + ' | ' + await text(pageB, '[data-game] [data-tip]');
    });
    await step(pageB, 'Open My Team by link.', 'An empty state: no fantasy team.', async () => {
      await go(pageB, '#/team');
      check('N My Team shows the no-fantasy empty state', (await count(pageB, '[data-no-fantasy]')) === 1);
      return await text(pageB, '[data-no-fantasy]');
    });
    await step(pageB, 'Open Thursday\'s Lanterns game at the Grebes.', 'From outside the home countries, Corvane Pass carries it with no blackout, and Noa holds it.', async () => {
      await go(pageB, '#/game/g-20261203-cbl-hal');
      const w = (await b.read('tallyhorn.watch.options', {game_id: 'g-20261203-cbl-hal'})).games[0];
      check('N Noa can watch on Corvane Pass with no blackouts', w.watchable_with_held_services
        && (await pageB.getAttribute('[data-watch-verdict]', 'data-ok')) === 'true' && (await count(pageB, '[data-blacked-out]')) === 0 && (await text(pageB, '[data-channel="Corvane Pass"]')).includes('you have it'));
      return await text(pageB, '[data-watch]');
    });

    await step(pageB, 'On Settings turn spoiler mode on for the Calder Bay Lanterns, then off.', 'spoilers.set twice: on, then off.', async () => {
      await go(pageB, '#/settings');
      await click(pageB, '[data-spoiler-team="Calder Bay Lanterns"] [data-action=toggle-spoiler]');
      const on = (await b.read('tallyhorn.account.get')).account.spoilers.find(s => s.team.name === 'Calder Bay Lanterns')?.enabled;
      await click(pageB, '[data-spoiler-team="Calder Bay Lanterns"] [data-action=toggle-spoiler]');
      const off = (await b.read('tallyhorn.account.get')).account.spoilers.find(s => s.team.name === 'Calder Bay Lanterns')?.enabled;
      check('N the spoiler switch turns on and off through spoilers.set', on === true && off === false);
      return 'Enabled ' + on + ' → ' + off;
    });
    await step(pageB, 'Tick Halden Grebes under Favourite teams and click Save settings.', 'account.update adds the Grebes to the favourites; region, time zone and services stay.', async () => {
      const before_ = (await b.read('tallyhorn.account.get')).account;
      await pageB.locator('[data-favorites] label', {hasText: 'Halden Grebes'}).locator('input').check();
      await click(pageB, '[data-action=save-settings]');
      const now = (await b.read('tallyhorn.account.get')).account;
      check('N Save settings stores the new favourite and keeps the rest', now.favorite_teams.some(t => t.name === 'Halden Grebes') && now.region.region_id === before_.region.region_id
        && now.time_zone === before_.time_zone && JSON.stringify(now.services) === JSON.stringify(before_.services));
      return await text(pageB, '#status') + ' Favourites: ' + now.favorite_teams.map(t => t.name).join(', ');
    });

    // ================= Run C: read-only (the dataset's scenario profile: the 17 read tools) =================
    sequence('s5', 'Read-only account (scenario profile)', null);
    const c = await host('browser-tallyhorn-read-only', {profile: 'scenario'});
    report.runs['browser-tallyhorn-read-only'].policy = 'scenario profile of data/evaluation/policies.json: the 17 read tools';
    const pageC = await open(c);
    await step(pageC, 'Open My Team in a run whose policy allows reads only.', 'The lineup with a read-only note and no Move or Drop controls.', async () => {
      await go(pageC, '#/team');
      const tools = (await pageC.evaluate(async () => (await (await fetch('/api/tools')).json()).tools.map(t => t.name)));
      check('S5 the read-only run shows no write controls', tools.length === 17 && (await count(pageC, '[data-write]')) === 0 && (await count(pageC, 'select[name=move]')) === 0 && (await count(pageC, '[data-read-only]')) === 1);
      return await text(pageC, '[data-read-only]') + ' (' + tools.length + ' read tools discovered)';
    });
    pageC.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageC, 'Send a lineup save straight to the Host from the page.', 'The Host refuses it with 403; nothing changes.', async () => {
      const lineup = JSON.stringify(await lineupOf(c));
      const r = await direct(pageC, 'tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}, expected_version: await c.version(), request_id: 'forbidden'});
      check('S5 the Host refuses a write tool outside the policy', r.http === 403 && JSON.stringify(await lineupOf(c)) === lineup);
      return 'HTTP ' + r.http + ' "' + r.body.error + '"';
    }, {shot: false});

    const scanned = report.visible_scan, hits = kinds => scanned.hits.filter(x => kinds.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone with its abbreviation: no UTC, GMT, Z-suffixed or raw ISO time',
      scanned.states >= 40 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Tallyhorn ID in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
    const last = pages.at(-1);
    if (last) {
      report.failure = await last.evaluate(() => ({route: location.hash, status: document.querySelector('#status')?.textContent, code: document.querySelector('#status')?.dataset.code || null,
        busy: document.querySelector('#app')?.getAttribute('aria-busy'), renders: document.querySelector('#app')?.dataset.renders})).catch(() => null);
      await last.screenshot({path: path.join(out, 'failure.png')}).catch(() => {});
    }
  } finally {
    report.finished_at = new Date().toISOString();
    for (const cl of clients) await cl.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
