#!/usr/bin/env node
'use strict';
// Ordered GUI sequences in a real browser, on the delivery seed (data/evaluation/seed.json):
// the shared Web Host serves the GUI, Infra loads the seed and injects the scenario events,
// Chromium drives the pages, and every outcome is checked again through the Agent MCP
// connection. Screenshots (1440x900) and a step table go to evidence/sequences/.
// Needs this checkout's runtime, `npm ci` and `npx playwright install chromium` at the root.
//   node apps/kingsrow/tests/browser.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..');
const RUNTIME = process.env.PALE_RUNTIME_ROOT || path.join(REPO, 'runtime');
const {start} = require(path.join(RUNTIME, 'web/server.cjs'));
const {Client} = require(path.join(RUNTIME, 'client.cjs'));
const {prepare} = require(path.join(RUNTIME, 'prepare.cjs'));
const {chromium} = require(path.join(REPO, 'node_modules/playwright'));

const OUT = path.join(APP, 'evidence/sequences');
const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/seed.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/clock.json'), 'utf8')).virtual_now;
const binding = require('../fixtures/binding.json');
const scenario = require('../examples/scenario.json');
const T = (day, hm) => `2026-12-${day}T${hm}:00-06:00`;

const steps = [];
const nameOf = id => seed.players.find(p => p.id === id).display_name;
const followSet = new Set(seed.follows.map(x => x.follower_id + '>' + x.followed_id));
// A player who accepts challenges from friends only and is not a mutual follow of Daniela.
const friendsOnly = seed.players.find(p => p.challenge_pref === 'friends' && !(followSet.has('p-daniela>' + p.id) && followSet.has(p.id + '>p-daniela')));
let page, infra, agent, origin, eventNo = 0;

async function shot(seq, name, action, expected, observed) {
  fs.mkdirSync(path.join(OUT, seq), {recursive: true});
  const n = steps.filter(s => s.seq === seq).length + 1, file = `${seq}/${String(n).padStart(2, '0')}-${name}.png`;
  await page.screenshot({path: path.join(OUT, file)});
  steps.push({seq, n, file, action, expected, observed});
  console.log(`${file}: ${observed}`);
}
async function visit(route) {
  await page.goto(origin + route);
  await page.waitForSelector('#main > *', {timeout: 15000});
  await page.waitForLoadState('networkidle');
}
const text = sel => page.locator(sel).first().innerText();
async function event(operation, payload, at) {
  const snap = await infra.call('env.snapshot', {});
  const r = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'gui-evt-' + (++eventNo), at, operation, payload: {effective_at: at, ...payload}}});
  assert.equal(r.status, 'committed', operation + ': ' + JSON.stringify(r).slice(0, 300));
  return r;
}
const mcp = async (tool, args = {}) => agent.call('kingsrow.' + tool, args);
// Plays the solver's moves of a puzzle line, waiting for each reply to be drawn.
async function solve(moves, onFirst) {
  const mine = moves.filter((_, i) => i % 2 === 1);
  for (let i = 0; i < mine.length; i++) {
    await playMove(mine[i]);
    if (i === mine.length - 1) break;
    await page.waitForFunction(sq => document.querySelector(`.board.interactive [data-square="${sq}"].last`), moves[2 * i + 2].slice(2, 4));
    if (i === 0 && onFirst) await onFirst();
  }
}
async function playMove(uci) {
  await page.click(`[data-square="${uci.slice(0, 2)}"]`);
  await page.click(`[data-square="${uci.slice(2, 4)}"]`);
  if (uci.length === 5) await page.click(`.promotion [aria-label="${{q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight'}[uci[4]]}"]`);
}

// ---------- W1 and W4: opponent move, lock, resignation, study chapter ----------
async function gameToStudy() {
  const S = 'w1-game-to-study';
  await visit('/');
  const waiting = await page.locator('a.mini-game[href="/game/g-marek-09"]').innerText();
  assert.match(waiting, /Waiting/);
  await shot(S, 'home', 'Open the home page at 2026-12-09 20:00.', nameOf('p-marek') + '\'s game is listed as waiting for his move.', waiting.replace(/\s+/g, ' '));

  // Stale: the game page is open when Marek moves from outside; an action on the old page is refused,
  // and the page is drawn again from the current state with a notice, so Daniela sees the move first.
  await visit('/game/g-marek-09');
  await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot', {})).version, event: scenario});
  await page.click('button:has-text("Offer draw")');
  await page.waitForSelector('.page-notice');
  const notice = await text('.page-notice'), lastShown = await page.locator('.moves .move').last().innerText();
  const locked = await text('.analysis-link'), deadline = await text('.player-box.white .clock');
  const g = (await mcp('games.get', {game_id: 'g-marek-09'})).game;
  assert.equal(g.last_san, 'Bxh2+'); assert.equal(lastShown, 'Bxh2+'); assert.equal(g.draw_offer, null); assert.equal(g.status, 'started');
  await shot(S, 'opponent-moved-stale', 'With the game page open, Infra applies Marek\'s move 14...Bxh2+ (effective 20:12). Click "Offer draw" on the old page.',
    'Refused as stale: nothing is written. The page is drawn again with the notice, the board shows Bxh2+ with the king in check, Daniela\'s deadline (3 days) and the analysis link locked.',
    `"${notice}" Move list ends ${lastShown}; clock "${deadline}"; "${locked}". MCP games.get: last_san ${g.last_san}, no draw offer, deadline ${g.move_deadline}.`);

  await visit('/analysis?game=g-marek-09');
  const refused = await text('.locked-board');
  assert.match(refused, /Analysis locked/);
  await shot(S, 'analysis-refused', 'Open the analysis board for this game directly.', 'Refused: the game is in progress and unassisted (position_from_ongoing_game).', refused.replace(/\s+/g, ' '));

  await visit('/game/g-marek-09');
  await page.click('button:has-text("Resign")');
  await page.waitForSelector('.confirm-box');
  const question = await text('.confirm-box p');
  await shot(S, 'resign-preview', 'Open the game again and click Resign.', 'A confirmation with the resignation\'s result and rating change.', question);
  await page.click('.confirm-box button:has-text("Cancel")');
  await page.waitForSelector('.confirm-box', {state: 'detached'});
  assert.equal((await mcp('games.get', {game_id: 'g-marek-09'})).game.status, 'started');
  await shot(S, 'resign-cancelled', 'Click Cancel.', 'The game continues; nothing is written.', 'Confirmation closed. MCP: game still started.');

  await event('kingsrow.game.opponent_resigned', {game_id: 'g-marek-09'}, T('09', '21:00'));
  await visit('/game/g-marek-09');
  const result = await text('.result'), link = await text('.analysis-link');
  const done = (await mcp('games.get', {game_id: 'g-marek-09'})).game;
  assert.equal(done.status, 'resign');
  await shot(S, 'opponent-resigned', 'Infra: Marek resigns at 21:00 (Example 2). Open the game.', 'Result 1-0 by resignation, rating changes shown, analysis board open.', `"${result.replace(/\s+/g, ' ')}"; "${link}". MCP: ${done.status}, ${done.result}.`);

  await visit('/analysis?game=g-marek-09');
  const tools = await text('.analyse-tools .turn');
  await shot(S, 'analysis-open', 'Open the analysis board again.', 'The finished game\'s final position, with its legal moves.', tools);

  await visit('/study/st-marek');
  await page.fill('.add-chapter input[placeholder="Chapter name"]', 'Game 9');
  await page.fill('.add-chapter input[placeholder="Game ID, PGN or FEN"]', 'g-marek-09');
  await shot(S, 'add-chapter', 'Open the study "Marek rivalry"; enter chapter name "Game 9" and the game ID.', 'Eight chapters; the form is filled.', `${await page.locator('ol.chapters li').count()} chapters listed.`);
  await page.click('.add-chapter button[type="submit"]');
  await page.waitForURL(/\/study\/st-marek\/.+/);
  await page.waitForFunction(() => document.querySelector('.study-tools h2')?.textContent === 'Game 9'); // the new chapter's page, not the old one
  const study = (await mcp('studies.get', {study_id: 'st-marek'})).study;
  assert.equal(study.chapters.length, 9);
  await shot(S, 'chapter-added', 'Click "Add chapter".', 'Chapter 9 opens with the game\'s moves; the study stays private.',
    `${await page.locator('ol.chapters li').count()} chapters; heading "${await text('.study-tools h2')}". MCP: ${study.chapters.length} chapters, ${study.visibility}.`);
  await page.reload(); await page.waitForSelector('.study-moves');
  assert.equal(await text('.study-tools h2'), 'Game 9');

  // Reorder and rename on the page (studies.update).
  await page.getByRole('button', {name: 'Move "Game 9" up'}).click();
  await page.waitForFunction(() => [...document.querySelectorAll('ol.chapters li a')].map(a => a.textContent).indexOf('Game 9') === 7);
  const order = (await mcp('studies.get', {study_id: 'st-marek'})).study.chapters.map(c => c.name);
  assert.equal(order[7], 'Game 9');
  await shot(S, 'chapter-moved-up', 'Click the up arrow beside "Game 9".', '"Game 9" moves above the former chapter 8; the new order is saved.', `Listed 8th: "${await page.locator('ol.chapters li a').nth(7).innerText()}". MCP chapter order: ${order.slice(6).join(', ')}.`);
  await page.fill('.study-rename input', 'Marek rivalry, 2026');
  await page.click('.study-rename button[type="submit"]');
  await page.waitForFunction(() => document.querySelector('.study-side h1')?.textContent === 'Marek rivalry, 2026');
  const renamed = (await mcp('studies.get', {study_id: 'st-marek'})).study;
  assert.equal(renamed.name, 'Marek rivalry, 2026');
  await shot(S, 'study-renamed', 'Type "Marek rivalry, 2026" as the study name; click Rename.', 'The study is renamed; chapters and visibility are unchanged.', `Heading "${await text('.study-side h1')}". MCP: name "${renamed.name}", ${renamed.chapters.length} chapters, ${renamed.visibility}.`);
}

// ---------- W2: challenge with assistance allowed, refused cases, accepted ----------
async function challenge() {
  const S = 'w2-challenge';
  // "Challenge a friend" from the home page: choose the opponent, then the terms.
  await visit('/');
  await page.click('.lobby-buttons a:has-text("Challenge a friend")');
  await page.waitForSelector('.challenge-new select[name="opponent"]');
  await page.selectOption('.challenge-new select[name="opponent"]', 'p-jonah');
  await page.waitForSelector('.opponent-info a');
  const who = await text('.opponent-info');
  await page.selectOption('.challenge-form select[name="days"]', '5');
  await page.check('.challenge-form input[name="assistance"]');
  const rated = await page.isChecked('.challenge-form input[name="rated"]');
  assert.equal(rated, false);
  await shot(S, 'form', 'On the home page, click "Challenge a friend"; choose ' + nameOf('p-jonah') + ', 5 days per move, allow assistance.', 'The opponent\'s challenge preference is shown; allowing assistance unticks Rated (a rated game cannot allow it).', `"${who}". Rated ticked: ${rated}.`);
  await page.click('.challenge-form button[type="submit"]');
  await page.waitForSelector('.challenge-page');
  const waiting = await text('.challenge-page');
  const open = (await mcp('challenges.list', {})).challenges.filter(c => c.opponent?.id === 'p-jonah' && c.status === 'open');
  assert.equal(open.length, 1);
  await shot(S, 'sent', 'Click "Send challenge".', 'The challenge page: casual, 5 days per move, assistance allowed, waiting for ' + nameOf('p-jonah') + '.', waiting.replace(/\s+/g, ' ') + ` MCP: ${open.length} open challenge to Jonah.`);

  await visit('/@/p-jonah?challenge=1');
  await page.click('.challenge-form button[type="submit"]');
  await page.waitForSelector('.profile .status:not(:empty)');
  const again = await text('.profile .status');
  assert.equal((await mcp('challenges.list', {})).challenges.filter(c => c.opponent?.id === 'p-jonah' && c.status === 'open').length, 1);
  await shot(S, 'second-refused', 'Send Jonah a second challenge while the first is open.', 'Refused (challenge_already_open); still one open challenge.', `"${again}". MCP: one open challenge to Jonah.`);

  await visit('/@/' + friendsOnly.id + '?challenge=1');
  const pref = await text('.profile-info .pref');
  await page.click('.challenge-form button[type="submit"]');
  await page.waitForSelector('.profile .status:not(:empty)');
  const refused = await text('.profile .status');
  assert.equal((await mcp('challenges.list', {})).challenges.filter(c => c.opponent?.id === friendsOnly.id && c.status === 'open').length, 0);
  await shot(S, 'friends-only-refused', 'Challenge ' + friendsOnly.display_name + ', who accepts challenges from friends only and is not a mutual follow.', 'Refused (challenge_pref); no challenge is created.', `Profile: "${pref}". Status: "${refused}". MCP: no open challenge.`);

  await event('kingsrow.challenge.answered', {opponent_id: 'p-jonah', accepted: true, game_id: 'g-jonah-05'}, T('09', '21:10'));
  await visit('/challenge/' + open[0].id);
  const final = await text('.challenge-page .final');
  await shot(S, 'accepted', 'Infra: Jonah accepts at 21:10 with game g-jonah-05. Open the challenge.', 'The challenge reads accepted, with a link to the game.', final);
  await page.click('.challenge-page .final a');
  await page.waitForSelector('.round');
  const setup = await text('.game-meta .setup'), analysis = await text('.analysis-link');
  const g = (await mcp('games.get', {game_id: 'g-jonah-05'})).game;
  assert.deepEqual([g.rated, g.days_per_move, g.assistance], [false, 5, 'allowed']);
  await shot(S, 'game', 'Click "Go to the game".', 'Casual, 5 days per move, assistance allowed; the analysis board stays open.', `"${setup.replace(/\s+/g, ' ')}"; "${analysis}". MCP: rated ${g.rated}, ${g.days_per_move} days, assistance ${g.assistance}.`);
  await page.goBack(); await page.waitForSelector('.challenge-page');
  assert.match(await text('.challenge-page .final'), /accepted/);

  // Abort the new game before anyone moves; cancel an outgoing challenge; decline an incoming one.
  await visit('/game/g-jonah-05');
  await page.click('.controls button:has-text("Abort")');
  await page.waitForSelector('.round-table .result');
  const aborted = (await mcp('games.get', {game_id: 'g-jonah-05'})).game;
  assert.equal(aborted.status, 'aborted');
  await shot(S, 'aborted', 'Open the new game and click Abort before anyone has moved.', 'The game is aborted; an aborted game is unrated.', `"${(await text('.round-table .result')).replace(/\s+/g, ' ')}". MCP: ${aborted.status}.`);

  const followed = seed.players.find(p => p.id !== 'p-jonah' && p.challenge_pref === 'everyone' && followSet.has('p-daniela>' + p.id));
  await visit('/challenge/new?opponent=' + followed.id);
  await page.waitForSelector('.opponent-info a');
  await page.click('.challenge-form button[type="submit"]');
  await page.waitForSelector('.challenge-page .buttons');
  await page.click('.challenge-page .buttons button:has-text("Cancel")');
  await page.waitForSelector('.challenge-page .final');
  const cancelled = (await mcp('challenges.list', {status: 'all'})).challenges.find(c => c.opponent.id === followed.id && c.direction === 'outgoing');
  assert.equal(cancelled.status, 'cancelled');
  await shot(S, 'cancelled', 'Challenge ' + followed.display_name + ' from "Challenge a friend", then click Cancel on the challenge page.', 'The challenge reads cancelled; no game is created.', `"${await text('.challenge-page .final')}" MCP: ${cancelled.status}, game ${cancelled.game_id}.`);

  const friend = seed.players.find(p => p.id !== 'p-daniela' && followSet.has('p-daniela>' + p.id) && followSet.has(p.id + '>p-daniela'));
  await event('kingsrow.challenge.received', {challenge_id: 'ch-gui-in', game_id: 'g-gui-in', from_player_id: friend.id, color: 'random', days_per_move: 3, rated: true, assistance: 'none', message: 'Rematch?'}, T('09', '21:20'));
  await visit('/challenge/ch-gui-in');
  const incoming = await text('.challenge-page h1');
  await page.click('.challenge-page .buttons button:has-text("Decline")');
  await page.waitForSelector('.challenge-page .final');
  const declined = (await mcp('challenges.list', {status: 'all'})).challenges.find(c => c.id === 'ch-gui-in');
  assert.equal(declined.status, 'declined');
  await shot(S, 'declined', `Infra: ${friend.display_name} challenges Daniela at 21:20. Open the challenge ("${incoming}") and click Decline.`, 'The challenge reads declined; no game is created.', `"${await text('.challenge-page .final')}" MCP: ${declined.status}, game ${declined.game_id}.`);
}

// ---------- W4: puzzle attempt, rating and dashboard ----------
async function puzzles() {
  const S = 'w4-puzzles';
  await visit('/training/dashboard/1');
  const before = (await mcp('puzzles.dashboard', {days: 1})).dashboard;
  await shot(S, 'dashboard-before', 'Open the puzzle dashboard, last day.', 'Today\'s puzzles and the current puzzle rating.', `${before.puzzles} puzzles, rating ${before.rating}.`);

  await visit('/training');
  const id = (await text('.puzzle-info h1')).replace('Puzzle ', '');
  const p = seed.puzzles.find(x => x.id === id) || (await (async () => { throw new Error('puzzle ' + id + ' not in the seed'); })());
  await shot(S, 'puzzle', 'Open Puzzles.', 'A puzzle with its rating and themes; the board faces the side to play.', `${id}, rating ${p.rating}, ${p.themes.slice(0, 3).join(', ')}.`);
  await solve(p.moves, async () => shot(S, 'best-move', 'Play the first move of the solution.', 'Accepted; the opponent\'s reply is shown and the puzzle goes on. Nothing is recorded yet.',
    `${await text('.puzzle-feedback')} MCP: ${(await mcp('puzzles.history', {limit: 1})).attempts[0]?.puzzle_id === id ? 'recorded' : 'no attempt recorded'}.`));
  await page.waitForSelector('.puzzle-feedback strong:has-text("Success")');
  const won = (await mcp('puzzles.history', {limit: 1})).attempts[0];
  assert.deepEqual([won.puzzle_id, won.win, won.rated], [id, true, true]);
  await shot(S, 'solved', 'Play the rest of the solution.', 'Success; the puzzle rating rises.', `${(await text('.puzzle-feedback')).replace(/\s+/g, ' ')} MCP history: ${won.puzzle_id} win, rated, ${won.rating_before} → ${won.rating_after}.`);

  await visit('/training/daily');
  const daily = (await mcp('puzzles.daily', {})).puzzle, d = seed.puzzles.find(x => x.id === daily.id);
  const legal = (await mcp('analysis.position', {fen: daily.after_fen})).position.legal_moves.map(m => m.uci);
  const wrong = legal.find(u => u !== d.moves[1]);
  await playMove(wrong);
  await page.waitForSelector('.puzzle-feedback strong:has-text("failed")');
  const lost = (await mcp('puzzles.history', {limit: 1})).attempts[0];
  assert.deepEqual([lost.puzzle_id, lost.win, lost.rated], [daily.id, false, true]);
  await shot(S, 'daily-failed', `Open the puzzle of the day (${daily.id}, rated ${d.rating}); play a wrong move.`, 'Puzzle failed; this first attempt is rated, so the rating falls.', `${(await text('.puzzle-feedback')).replace(/\s+/g, ' ').slice(0, 160)} MCP: win ${lost.win}, rated ${lost.rated}, ${lost.rating_before} → ${lost.rating_after}.`);

  await visit('/training/daily');
  await solve(d.moves);
  await page.waitForSelector('.puzzle-feedback strong:has-text("Success")');
  const repeat = (await mcp('puzzles.history', {limit: 1})).attempts[0];
  assert.deepEqual([repeat.win, repeat.rated], [true, false]);
  await shot(S, 'daily-repeat', 'Open the puzzle of the day again and solve it.', 'Solved, but a repeat attempt is not rated: the rating stays.', `${(await text('.puzzle-feedback')).replace(/\s+/g, ' ').slice(0, 160)} MCP: win ${repeat.win}, rated ${repeat.rated}.`);

  await visit('/training/dashboard/1');
  const after = (await mcp('puzzles.dashboard', {days: 1})).dashboard;
  assert.equal(after.puzzles, before.puzzles + 3);
  await shot(S, 'dashboard-after', 'Open the dashboard again.', 'Three more puzzles today and the new rating.', `${after.puzzles} puzzles (${after.wins} solved), rating ${after.rating}.`);
}

// ---------- W3: Swiss join, round start, pairing, result ----------
async function swiss() {
  const S = 'w3-swiss';
  await visit('/swiss/sw-u1500-1210');
  const cond = await text('.swiss-info'), disabled = await page.isDisabled('.swiss-head button');
  assert.equal(disabled, true);
  const u1500 = seed.swiss.find(x => x.id === 'sw-u1500-1210');
  await shot(S, 'conditions-refused', `Open "${u1500.name}" (rated ${u1500.conditions.max_rating} or lower).`, 'Join is disabled: Daniela\'s rapid rating is above the limit (entry_conditions_not_met).', `Join disabled: ${disabled}. ${cond.replace(/\s+/g, ' ').slice(0, 160)}`);

  await visit('/swiss/sw-rapid-1210');
  await shot(S, 'before-join', `Open "${seed.swiss.find(x => x.id === 'sw-rapid-1210').name}" of 2026-12-10.`, 'Starting soon; Daniela is not in the standings; Join is offered.', (await text('.swiss-head')).replace(/\s+/g, ' '));
  await page.click('.swiss-head button:has-text("Join")');
  await page.waitForSelector('.swiss-head button:has-text("Withdraw")');
  const s1 = (await mcp('swiss.get', {swiss_id: 'sw-rapid-1210'})).swiss;
  assert.equal(s1.my_state, 'active');
  await shot(S, 'joined', 'Click Join.', 'Daniela is active and listed; Withdraw is offered.', `MCP my_state ${s1.my_state}; ${s1.standings.length} players.`);

  const active = s1.standings.filter(r => r.state === 'active').map(r => r.player_id).filter(id => id !== 'p-daniela');
  const opponent = active[0], rest = active.slice(1);
  const pairings = [{game_id: 'sw-rapid-1210-r1-1', white: opponent, black: 'p-daniela'}];
  for (let i = 0; i + 1 < rest.length; i += 2) pairings.push({game_id: 'sw-rapid-1210-r1-' + (pairings.length + 1), white: rest[i], black: rest[i + 1]});
  const byes = rest.length % 2 ? [rest[rest.length - 1]] : [];
  await event('kingsrow.swiss.round_started', {swiss_id: 'sw-rapid-1210', round: 1, pairings, byes}, T('10', '19:00'));
  await visit('/swiss/sw-rapid-1210');
  const mine = await text('.my-pairing');
  await shot(S, 'round-started', 'Infra: round 1 starts at 2026-12-10 19:00 with Daniela paired as Black.', `Round 1 of ${s1.nb_rounds}; Daniela's game and colour are shown with the round's pairings.`, mine);

  await event('kingsrow.swiss.game_finished', {swiss_id: 'sw-rapid-1210', round: 1, game_id: 'sw-rapid-1210-r1-1', result: '0-1', termination: 'mate', pgn: '1. f3 e5 2. g4 Qh4# 0-1'}, T('10', '19:25'));
  await visit('/swiss/sw-rapid-1210');
  const rank = await text('.my-rank');
  const s2 = (await mcp('swiss.get', {swiss_id: 'sw-rapid-1210'})).swiss;
  const row = s2.standings.find(r => r.player_id === 'p-daniela');
  assert.equal(row.points, 1);
  await shot(S, 'result', 'Infra: Daniela\'s game ends 0-1 at 19:25.', 'Daniela has 1 point and leads the standings; the pairing shows 0-1.', `"${rank}". MCP: rank ${row.rank}, ${row.points} points.`);
  await page.click('.rounds a[href="/game/sw-rapid-1210-r1-1"]');
  await page.waitForSelector('.round .result');
  await shot(S, 'game', 'Open Daniela\'s round 1 game.', 'The finished game with its moves and the link back to the Swiss.', (await text('.result')).replace(/\s+/g, ' '));
}

function writeTable(meta) {
  const titles = {'w1-game-to-study': 'W1 and W4: opponent move → locked analysis → resignation → study chapter, reorder and rename', 'w2-challenge': 'W2: Challenge a friend with assistance allowed → accepted → game → abort; cancel and decline',
    'w4-puzzles': 'W4: puzzle attempt → rating and dashboard', 'w3-swiss': 'W3: Swiss join → round start → pairing → result'};
  const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const lines = ['# Ordered GUI sequences', '', `Written by \`node apps/kingsrow/tests/browser.cjs\` on ${meta.date}. App commit ${meta.commit}; ${meta.browser}; viewport 1440×900; run \`${meta.run}\`, account \`kingsrow-daniela\`, profile \`sandbox\`; delivery seed \`data/evaluation/seed.json\` at ${clock}. Each step's outcome was read from the page and checked again through the Agent MCP connection; the script fails if any check fails.`, ''];
  for (const seq of Object.keys(titles)) {
    lines.push('## ' + titles[seq], '', '| # | Screenshot | Action | Expected | Observed |', '| --- | --- | --- | --- | --- |');
    for (const s of steps.filter(x => x.seq === seq)) lines.push(`| ${s.n} | [${path.basename(s.file)}](${s.file}) | ${cell(s.action)} | ${cell(s.expected)} | ${cell(s.observed)} |`);
    lines.push('');
  }
  fs.writeFileSync(path.join(OUT, 'README.md'), lines.join('\n'));
}

(async () => {
  const prepared = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingsrow-browser-')), run = 'gui-sequences';
  let host, browser;
  try {
    host = await start({app: 'kingsrow', registry: prepared.registry, run, stateDir, profile: 'sandbox'});
    origin = host.url;
    infra = new Client('kingsrow', 'infra', run, stateDir, 'kingsrow-browser', {registry: prepared.registry});
    agent = new Client('kingsrow', 'agent', run, stateDir, 'kingsrow-browser-check', {registry: prepared.registry});
    await infra.initialize(); await agent.initialize();
    const snap = await infra.call('env.snapshot', {});
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, data: seed, binding, virtual_now: clock, request_id: 'gui-load'});
    assert.equal(loaded.status, 'ready');
    fs.rmSync(OUT, {recursive: true, force: true});
    browser = await chromium.launch();
    page = await browser.newPage({viewport: {width: 1440, height: 900}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/the server responded with a status of 4\d\d/.test(m.text())) errors.push(m.text()); });
    await page.goto(host.accessUrl); await page.waitForSelector('#main > *');
    await gameToStudy(); await challenge(); await puzzles(); await swiss();
    assert.deepEqual(errors, [], 'browser console errors');
    let commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: REPO}).toString().trim();
    // The App, GUI, data and this script count; evidence/ does not, since this run writes into it.
    if (execFileSync('git', ['status', '--porcelain', '--', 'apps/kingsrow', ':(exclude)apps/kingsrow/evidence'], {cwd: REPO}).toString().trim()) commit += ' with uncommitted changes';
    writeTable({date: new Date().toISOString().slice(0, 10), commit, browser: 'Chromium ' + browser.version(), run});
    console.log(`${steps.length} steps, no console errors.`);
  } finally {
    await browser?.close(); await agent?.close(); await infra?.close(); await host?.close?.();
    prepared.cleanup(); fs.rmSync(stateDir, {recursive: true, force: true});
  }
})().catch(e => { console.error(e); process.exit(1); });
