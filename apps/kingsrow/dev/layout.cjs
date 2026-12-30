#!/usr/bin/env node
'use strict';
// Layout pairs for evidence/layout, measured with the gui-layout-compare skill
// (skills/env/skills/gui-layout-compare) at 1440x900, the viewport of evidence/sequences.
//   1. Reference: the 13 Lichess captures (MHTML, kept outside the repository), measured by
//      dev/layout_reference.py with the skill's own code; their pictures have usernames blurred.
//   2. Candidate: the shared Web Host serves the GUI, Infra loads the delivery seed at its clock,
//      the Agent opens one outgoing challenge (the only state the seed does not hold), and the
//      skill's layout_facts.py measures the 13 matching pages in the access URL's session.
//   3. layout_compare.py scores the pairs and writes layout-compare.txt and report/index.html.
// Writes evidence/layout/ (facts, scores, report, README) and evidence/reference/ (one blurred
// Lichess picture per workflow). The raw pictures stay in .artifacts/kingsrow-layout/; the
// report keeps its own copies. Needs this checkout's runtime, Google Chrome, and Python 3.9+
// with the skill's pinned Playwright (tests/gui_layout_compare/requirements.txt):
//   node apps/kingsrow/dev/layout.cjs --captures ../kingsrow-mhtml --python .artifacts/pyenv/bin/python
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const {execFileSync, spawn} = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..');
const RUNTIME = process.env.PALE_RUNTIME_ROOT || path.join(REPO, 'runtime');
const {start} = require(path.join(RUNTIME, 'web/server.cjs'));
const {Client} = require(path.join(RUNTIME, 'client.cjs'));
const {prepare} = require(path.join(RUNTIME, 'prepare.cjs'));
const SKILL = path.join(REPO, 'skills/env/skills/gui-layout-compare/scripts');
const OUT = path.join(APP, 'evidence/layout'), REF_OUT = path.join(APP, 'evidence/reference');
const SHOTS = path.join(REPO, '.artifacts/kingsrow-layout');
const W = 1440, H = 900, SETTLE = 1200;

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const captures = path.resolve(arg('--captures', path.join(REPO, '../kingsrow-mhtml')));
const python = (p => p.includes('/') ? path.resolve(p) : p)(arg('--python', process.env.PYTHON || 'python3'));
const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/seed.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/clock.json'), 'utf8')).virtual_now;
const binding = require('../fixtures/binding.json');
const OPPONENT = 'p-rhea';

// One row per layout pair, in the plan's order. Lichess sources withhold usernames and the IDs of
// individuals' games, challenges and studies; "capture account" is the author's free account,
// registered for these captures. States on the two sides are matched as far as each product allows.
const PAIRS = [
  {name: 'game-finished', file: '01-game-finished.mhtml', source: 'https://lichess.org/game/<id>', signed: 'signed out',
    ref: 'finished casual correspondence game against the Lichess computer, checkmate', route: '/game/g-c-010-11',
    app: 'finished rated correspondence game, Celia Calloway vs Daniela Ruiz, checkmate on Dec 9'},
  {name: 'game-in-progress', file: '02-game-in-progress.mhtml', source: 'https://lichess.org/game/<id>', signed: 'capture account',
    ref: 'casual correspondence game in progress, the capture account to move after 1. d4 d5 (a Crazyhouse game: two piece pockets beside the board)', route: '/game/g-jonah-04',
    app: 'casual correspondence game with Jonah Pike in progress, Daniela to move after 3...Nf6, assistance allowed'},
  {name: 'analysis', file: '03-analysis.mhtml', source: 'https://lichess.org/analysis', signed: 'capture account',
    ref: 'analysis board after 23 half-moves played on it, move list showing', route: '/analysis?game=sw-rapid-260101-r5-3&ply=23',
    app: 'analysis board of Daniela\'s finished Swiss game against Rhea Castellanos at White\'s 12th move (half-move 23), move list showing'},
  {name: 'challenge', file: '04-challenge.mhtml', source: 'https://lichess.org/game/<challenge id>', signed: 'capture account',
    ref: 'open correspondence challenge by link, waiting for an opponent; cancelled after saving', route: null,
    app: 'open casual correspondence challenge to Rhea Castellanos, 3 days per move, opened by the Agent before measuring'},
  {name: 'profile', file: '05-profile.mhtml', source: 'https://lichess.org/@/<username>', signed: 'signed out',
    ref: 'another player\'s profile, Activity tab', route: '/@/p-marek', app: 'Marek Halloran\'s profile with his recent games'},
  {name: 'following', file: '06-following.mhtml', source: 'https://lichess.org/@/<capture account>/following', signed: 'capture account',
    ref: 'Friends page, 4 players followed', route: '/@/p-daniela/following', app: 'Daniela\'s following list, 12 followed and 11 followers'},
  {name: 'team', file: '07-team.mhtml', source: 'https://lichess.org/team/online-world-chess-lovers', signed: 'signed out',
    ref: 'a large public team\'s page', route: '/team/t-halsted', app: 'Halsted Knights, Daniela\'s club'},
  {name: 'swiss', file: '08-swiss.mhtml', source: 'https://lichess.org/swiss/OVGtf0sY', signed: 'signed out',
    ref: 'finished 7-round rapid team Swiss by Lichess Swiss', route: '/swiss/sw-rapid-261203', app: 'finished 5-round Halsted Thursday Rapid of Dec 3, 13 players'},
  {name: 'puzzle', file: '09-puzzle.mhtml', source: 'https://lichess.org/training', signed: 'signed out',
    ref: 'puzzle trainer, a new puzzle', route: '/training', app: 'puzzle trainer, the next puzzle'},
  {name: 'puzzle-dashboard', file: '10-puzzle-dashboard.mhtml', source: 'https://lichess.org/training/dashboard/30/dashboard', signed: 'capture account',
    ref: 'puzzle dashboard, last 30 days, 15 puzzles', route: '/training/dashboard/30', app: 'puzzle dashboard, last 30 days, 46 puzzles'},
  {name: 'studies', file: '11-studies-list.mhtml', source: 'https://lichess.org/study/mine/updated', signed: 'capture account',
    ref: 'the capture account\'s 3 studies, most recently updated first', route: '/study', app: 'Daniela\'s 10 studies'},
  {name: 'study', file: '12-study.mhtml', source: 'https://lichess.org/study/<id>', signed: 'signed out',
    ref: 'a public 64-chapter Caro-Kann study, first chapter', route: '/study/st-rapid', app: 'Thursday Rapid reviews, 20 chapters, last chapter'},
  {name: 'home', file: '13-home.mhtml', source: 'https://lichess.org/', signed: 'capture account',
    ref: 'home page, "1 game in play" tab', route: '/', app: 'home page, 2 games in play and the open challenge'}
];
// evidence/reference: one Lichess picture per workflow
const REFERENCE = [['w1-game', 'game-in-progress', 'W1 correspondence games'], ['w2-challenge', 'challenge', 'W2 challenges and follows'],
  ['w3-swiss', 'swiss', 'W3 teams and Swiss'], ['w4-puzzle', 'puzzle', 'W4 puzzles, studies and analysis'], ['w4-study', 'study', 'W4 puzzles, studies and analysis']];

function run(cmd, args, opts = {}) {
  console.log('$ ' + [cmd, ...args].map(a => /\s/.test(a) ? JSON.stringify(a) : a).join(' '));
  return execFileSync(cmd, args, {cwd: REPO, stdio: opts.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit', maxBuffer: 1 << 26});
}
const rel = p => path.relative(REPO, p);
// the Date header Chrome writes when it saves an MHTML page
function savedAt(file) {
  const head = Buffer.alloc(4096), fd = fs.openSync(file, 'r');
  fs.readSync(fd, head, 0, 4096, 0); fs.closeSync(fd);
  const m = head.toString('latin1').match(/^Date: (.+?)\r?$/m);
  return m ? new Date(m[1]).toISOString().replace('.000Z', 'Z') : 'unknown';
}

(async () => {
  for (const p of PAIRS) assert.ok(fs.existsSync(path.join(captures, p.file)), 'missing capture ' + p.file);
  for (const d of [OUT, REF_OUT, path.join(SHOTS, 'shots-ref'), path.join(SHOTS, 'shots-app')]) fs.rmSync(d, {recursive: true, force: true});
  fs.mkdirSync(OUT, {recursive: true}); fs.mkdirSync(REF_OUT, {recursive: true});
  const refFacts = path.join(OUT, 'reference.json'), appFacts = path.join(OUT, 'candidate.json');
  run(python, ['-I', rel(path.join(APP, 'dev/layout_reference.py')), captures, rel(refFacts), rel(path.join(SHOTS, 'shots-ref')), '--width', String(W), '--height', String(H)]);

  const prepared = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingsrow-layout-')), runId = 'gui-layout';
  let host, infra, agent, challengeId;
  try {
    host = await start({app: 'kingsrow', registry: prepared.registry, run: runId, stateDir, profile: 'sandbox'});
    infra = new Client('kingsrow', 'infra', runId, stateDir, 'kingsrow-layout', {registry: prepared.registry});
    agent = new Client('kingsrow', 'agent', runId, stateDir, 'kingsrow-layout-agent', {registry: prepared.registry});
    await infra.initialize(); await agent.initialize();
    let snap = await infra.call('env.snapshot', {});
    assert.equal((await infra.call('env.load_seed', {expected_version: snap.version, data: seed, binding, virtual_now: clock, request_id: 'layout-load'})).status, 'ready');
    snap = await infra.call('env.snapshot', {});
    const made = await agent.call('kingsrow.challenges.create', {opponent_id: OPPONENT, color: 'random', days_per_move: 3, rated: false, assistance: 'none', message: 'Fancy a Caro-Kann?', request_id: 'layout-challenge', expected_version: snap.version});
    assert.equal(made.status, 'committed', JSON.stringify(made).slice(0, 300));
    challengeId = made.challenge.id;
    for (const p of PAIRS) p.route = p.route || '/challenge/' + challengeId;
    const facts = [rel(path.join(SKILL, 'layout_facts.py')), rel(appFacts), ...PAIRS.map(p => `${p.name}=${host.url}${p.route}`),
      '--first', host.accessUrl, '--width', String(W), '--height', String(H), '--shots', rel(path.join(SHOTS, 'shots-app'))];
    // the access URL carries a session secret: it goes to the browser only, never into a file or the log
    console.log('$ ' + python + ' -I ' + facts.map(a => a.includes('access=') ? '<access URL>' : a).join(' '));
    // asynchronous: the Web Host runs in this process and must keep answering the browser
    const code = await new Promise((resolve, reject) => spawn(python, ['-I', ...facts], {cwd: REPO, stdio: 'inherit'}).on('error', reject).on('exit', resolve));
    assert.equal(code, 0, 'layout_facts.py failed');
  } finally {
    await agent?.close(); await infra?.close(); await host?.close?.();
    prepared.cleanup(); fs.rmSync(stateDir, {recursive: true, force: true});
  }
  assert.ok(!fs.readFileSync(appFacts, 'utf8').includes('access='), 'candidate facts hold the access URL');

  const compare = [rel(path.join(SKILL, 'layout_compare.py')), rel(refFacts), rel(appFacts), '--title', 'Kingsrow and Lichess'];
  fs.writeFileSync(path.join(OUT, 'layout-compare.txt'), run(python, ['-I', ...compare], {capture: true}).toString());
  const result = JSON.parse(run(python, ['-I', ...compare, '--json', '--no-report'], {capture: true}).toString());

  let commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: REPO}).toString().trim();
  if (execFileSync('git', ['status', '--porcelain', '--', 'apps/kingsrow/gui', 'apps/kingsrow/src'], {cwd: REPO}).toString().trim()) commit += ' with uncommitted GUI or App changes';
  let chrome = 'Google Chrome';
  try { chrome = execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--version']).toString().trim(); } catch {}
  const pw = execFileSync(python, ['-I', '-c', 'import importlib.metadata as m; print(m.version("playwright"))']).toString().trim();
  const refs = JSON.parse(fs.readFileSync(refFacts, 'utf8'));
  for (const p of PAIRS) { p.saved = savedAt(path.join(captures, p.file)); p.score = result.pages[p.name]?.score; }
  writeLayoutReadme({date: new Date().toISOString().slice(0, 10), commit, chrome, pw, challengeId, refs, result});
  for (const [file, name, workflow] of REFERENCE) fs.copyFileSync(path.join(OUT, refs[name].shot), path.join(REF_OUT, file + '.jpg'));
  writeReferenceReadme();
  console.log(fs.readFileSync(path.join(OUT, 'layout-compare.txt'), 'utf8').trim().split('\n').slice(-1)[0]);
})().catch(e => { console.error(e); process.exit(1); });

function scoreText(p) { return p.score == null ? 'unscored' : p.score.toFixed(2); }

function writeLayoutReadme({date, commit, chrome, pw, challengeId, refs, result}) {
  const status = result.status;
  const avg = result.average == null ? '—' : result.average.toFixed(2);
  const normalised = PAIRS.filter(p => refs[p.name]?.normalised).map(p => '`' + p.file + '`');
  const L = [
    '# Layout comparison with Lichess', '',
    `Measured with the [\`gui-layout-compare\`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill by \`node apps/kingsrow/dev/layout.cjs\` on ${date}. ` +
      `**Result: average ${avg} over ${result.scored_pages} scored pages of ${PAIRS.length}, pass mark 0.50 → ${status}.** ` +
      'The [report page](report/index.html) shows every pair side by side with its fact table; it opens from a checkout (GitHub shows HTML as source). ' +
      '[`layout-compare.txt`](layout-compare.txt) has the same tables as text; [`reference.json`](reference.json) and [`candidate.json`](candidate.json) are the measured facts.', '',
    '## Setup', '',
    `- App commit ${commit}; Host \`runtime/web/server.cjs\` of this checkout (PALE runtime 1.6.0); ${chrome}, headless, driven by Python Playwright ${pw}; viewport ${W}×${H}, device scale 1, settle time ${SETTLE} ms.`,
    `- Kingsrow: run \`gui-layout\`, account \`${binding.account_id || 'kingsrow-daniela'}\`, profile \`sandbox\`, the delivery seed \`data/evaluation/seed.json\` at ${clock}. Before measuring, the Agent opened one challenge (\`${challengeId}\`, to Rhea Castellanos): the seed holds no open challenge, and the challenge page needs one.`,
    '- Lichess: 13 pages saved by the author with Chrome\'s "Save as, Webpage, Single File" (MHTML), signed out or in the author\'s free account registered for these captures (the "capture account", with no history before). The MHTML files hold whole pages with other people\'s usernames, so they stay outside the repository, on the author\'s machine in a folder named `kingsrow-mhtml`.', '',
    '## Commands', '',
    'From the repository root:', '', '```sh',
    'python3 -m venv .artifacts/pyenv && .artifacts/pyenv/bin/pip install playwright==1.56.0   # the skill\'s pinned version',
    'node apps/kingsrow/dev/layout.cjs --captures <folder with the 13 MHTML files> --python .artifacts/pyenv/bin/python', '```', '',
    'which runs, in order:', '', '```sh',
    `python3 -I apps/kingsrow/dev/layout_reference.py <captures> apps/kingsrow/evidence/layout/reference.json .artifacts/kingsrow-layout/shots-ref --width ${W} --height ${H}`,
    `python3 -I skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/kingsrow/evidence/layout/candidate.json NAME=http://127.0.0.1:PORT/ROUTE ... --first <access URL> --width ${W} --height ${H} --shots .artifacts/kingsrow-layout/shots-app`,
    'python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/kingsrow/evidence/layout/reference.json apps/kingsrow/evidence/layout/candidate.json --title "Kingsrow and Lichess" > apps/kingsrow/evidence/layout/layout-compare.txt', '```', '',
    '`layout_reference.py` loads, settles and measures each capture with the skill\'s own `load()`, `FACTS` and `shoot()` (imported from `layout_facts.py`, not copied). It differs from `layout_facts.py` in three ways:',
    '- it blurs names in the picture after measuring (see Redaction);',
    '- it records each capture\'s URL as `file:///kingsrow-mhtml/<file>` rather than this machine\'s path;',
    '- it shows the Lichess top bar again on a capture saved after scrolling (see Normalisation).', '',
    'The raw pictures go to `.artifacts/kingsrow-layout/` (not committed); `report/` keeps its own copies. Rerunning step 3 from the committed facts without them gives a report without pictures.', '',
    '## Pairs', '',
    '| # | Pair | Score | Lichess capture | Saved (UTC) | Lichess state | Kingsrow page | Kingsrow state |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...PAIRS.map((p, i) => `| ${i + 1} | \`${p.name}\` | ${scoreText(p)} | \`${p.file}\` from ${p.source} (${p.signed}) | ${p.saved.replace('T', ' ').replace('Z', '')} | ${p.ref} | \`${p.route}\` | ${p.app} |`), '',
    'The [evidence index](../README.md#layout-pairs) explains the main difference of each pair.', '',
    '## Redaction', '',
    'The facts are measured first. Only then does `layout_reference.py` blur, with a CSS filter that repaints without moving any box:',
    '- every username: profile links, player names on boards and in lists, the signed-in tag, chat, the streamer list, and any text containing a name taken from a `/@/<name>` link or the signed-in user;',
    '- inputs holding a name or a Lichess link;',
    '- every picture that is not a Lichess asset, such as blog thumbnails and the images in a team description.', '',
    'The facts are therefore those of the unblurred page. Every reference picture was checked by eye. Lichess sources above withhold usernames and the IDs of individuals\' games, challenges and studies; the team and the Swiss event are public pages of Lichess teams.', '',
    '## Normalisation', '',
    (normalised.length ? `${normalised.join(' and ')} were saved after scrolling, so Lichess had hidden its top bar (class \`hide\` on \`#top\`). Facts and pictures are taken at the top of the page, where Lichess shows the bar, so \`layout_reference.py\` shows it again before measuring; \`reference.json\` marks those pages \`normalised\`.` : 'No capture needed normalising.'), '',
    'The captures do not carry Lichess\'s piece images, so boards show squares without pieces. Pieces are drawn inside the board, so the facts do not change.', ''
  ];
  fs.writeFileSync(path.join(OUT, 'README.md'), L.join('\n'));
}

function writeReferenceReadme() {
  const byName = Object.fromEntries(PAIRS.map(p => [p.name, p]));
  const L = ['# Lichess reference pictures', '',
    'One picture of Lichess per workflow, the reference product of the approved plan. Each is the first 2400 px of a page saved by the author as MHTML, at 1440×900, as measured for [`../layout/`](../layout/README.md). They are review evidence, not App assets: nothing in `gui/` uses them.', '',
    'Usernames, inputs holding a name or a Lichess link, and pictures uploaded by Lichess users are blurred (see [Redaction](../layout/README.md#redaction)). Boards show squares without pieces, because the saved pages do not carry Lichess\'s piece images.', '',
    '| Picture | Workflow | Source | Saved (UTC) | State |', '| --- | --- | --- | --- | --- |',
    ...REFERENCE.map(([file, name, workflow]) => { const p = byName[name]; return `| [\`${file}.jpg\`](${file}.jpg) | ${workflow} | ${p.source} (${p.signed}) | ${p.saved.replace('T', ' ').replace('Z', '')} | ${p.ref} |`; }), ''];
  fs.writeFileSync(path.join(REF_OUT, 'README.md'), L.join('\n'));
}
