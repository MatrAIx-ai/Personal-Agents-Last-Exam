'use strict';

// Layout comparison with the pale-env:gui-layout-compare skill (skills/env/skills/gui-layout-compare).
// Starts the TableRound pages on the public Web Host in two fresh sandbox runs (the last-seat scenario and the
// two-year history), loads each run's seed through a separate Infra MCP connection, measures every page of
// tests/reference-pages.json and its start.gg original at 1280x900 with the skill's layout_facts.py, scores the pairs
// with layout_compare.py and writes evidence/layout/: reference.json, candidate.json, layout-compare.txt, report/
// (the HTML comparison page with its pictures), run.json and README.md.
//
// Originals are measured from the MHTML files tests/reference.cjs saved from live GET-only sessions (kept outside the
// repository: TABLEROUND_ORIGINALS, default .artifacts/tableround-originals). Both sides run the skill's
// layout_facts.py unchanged through tests/layout_facts_readonly.py, which aborts any non-GET request to another host,
// blurs names and pictures in the pictures of originals, and prints the browser build; both sides use Playwright's
// Chromium (--browser chromium).
//   LAYOUT_PYTHON   Python 3.9+ with playwright (default: python3)
//   LAYOUT_SCRIPTS  the skill's scripts directory (default: skills/env/skills/gui-layout-compare/scripts)
// Usage: node apps/tableround/tests/layout.cjs [output-dir]

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {appRoot, repo, runtime, packageDigest, revision, scenarioSeed, historySeed, skillFlags} = require('./gui-evidence.cjs');
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));

const out = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/layout'));
const python = process.env.LAYOUT_PYTHON || 'python3';
const scripts = path.resolve(process.env.LAYOUT_SCRIPTS || path.join(repo, 'skills/env/skills/gui-layout-compare/scripts'));
const originals = path.resolve(process.env.TABLEROUND_ORIGINALS || path.join(repo, '.artifacts/tableround-originals'));
const registry = path.join(appRoot, 'registry.json');
const WIDTH = 1280;
const HEIGHT = 900;
const SETTLE = 3000;
const TITLE = 'TableRound pages and the start.gg originals';

const {pages: PAIRS, not_measured: NOT_MEASURED} = require('./reference-pages.json');
const RUNS = {
  'last-seat': {run: 'tableround-layout-last-seat', seed: () => scenarioSeed('last-seat'), account: 'tr-inez (Inez, captain of Copper)'},
  history: {run: 'tableround-layout-history', seed: historySeed, account: 'tr-inez (Inez, captain of Copper)'}
};

function exec(command, args) {
  return new Promise((resolve, reject) => {
    // UTF-8 mode: the skill writes its report with the platform default encoding, which is not UTF-8 on every Windows locale.
    const child = spawn(command, args, {stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8'}});
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(command + ' ' + args.join(' ') + ' exited ' + code + '\n' + stderr + stdout)));
  });
}

async function main() {
  const captures = JSON.parse(fs.readFileSync(path.join(originals, 'index.json'), 'utf8'));
  for (const p of PAIRS) {
    if (!fs.existsSync(path.join(originals, p.name + '.mhtml'))) throw new Error('Missing original ' + p.name + '.mhtml in ' + originals + ': run node apps/tableround/tests/reference.cjs first.');
  }
  fs.mkdirSync(out, {recursive: true});
  for (const entry of fs.readdirSync(out)) fs.rmSync(path.join(out, entry), {recursive: true, force: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tableround-layout-'));
  // Pictures are recorded relative to the facts files, so they stay on the same drive (git-ignored .artifacts/).
  const work = path.join(repo, '.artifacts', 'tableround-layout-work');
  fs.rmSync(work, {recursive: true, force: true});
  fs.mkdirSync(work, {recursive: true});
  const hosts = {};
  const clients = [];
  const runsMeta = [];
  try {
    for (const [key, spec] of Object.entries(RUNS)) {
      const host = await start({app: 'tableround', registry, run: spec.run, stateDir, profile: 'sandbox'});
      hosts[key] = host;
      const infra = new Client('tableround', 'infra', spec.run, stateDir, 'tableround-layout-infra', {registry});
      clients.push(infra);
      await infra.initialize();
      const seed = spec.seed();
      const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot', {})).version, data: seed.data,
        binding: seed.binding, virtual_now: seed.virtual_now, request_id: spec.run + '-load'});
      if (loaded.status !== 'ready') throw new Error('Seed for ' + spec.run + ' did not load: ' + JSON.stringify(loaded).slice(0, 300));
      runsMeta.push({key, run: spec.run, account: spec.account, seed: seed.label, seed_sha256: seed.sha256, virtual_now: seed.virtual_now, profile: 'sandbox', state_dir: 'temporary'});
    }

    const common = ['--width', String(WIDTH), '--height', String(HEIGHT), '--settle-ms', String(SETTLE), '--browser', 'chromium'];
    const facts = path.join(__dirname, 'layout_facts_readonly.py');
    const fileUrl = name => new URL('file:///' + path.join(originals, name + '.mhtml').split(path.sep).join('/')).href;
    const refLog = await exec(python, [facts, scripts, path.join(out, 'reference.json'), ...common, '--shots', path.join(work, 'ref'),
      ...PAIRS.map(p => p.name + '=' + fileUrl(p.name))]);
    // One measurement per run (each Host has its own access URL), merged into candidate.json.
    const candLogs = {};
    const candidate = {};
    for (const key of Object.keys(RUNS)) {
      const part = path.join(work, 'candidate-' + key + '.json');
      const shots = path.join(work, 'app-' + key);
      candLogs[key] = await exec(python, [facts, scripts, part, ...common, '--shots', shots, '--first', hosts[key].accessUrl,
        ...PAIRS.filter(p => p.candidate.run === key).map(p => p.name + '=' + hosts[key].url + p.candidate.route)]);
      for (const [name, row] of Object.entries(JSON.parse(fs.readFileSync(part, 'utf8')))) {
        if (row.shot) row.shot = path.relative(out, path.resolve(path.dirname(part), row.shot)).split(path.sep).join('/');
        candidate[name] = row;
      }
    }
    const ordered = Object.fromEntries(PAIRS.filter(p => candidate[p.name]).map(p => [p.name, candidate[p.name]]));
    fs.writeFileSync(path.join(out, 'candidate.json'), JSON.stringify(ordered, null, 1) + '\n');

    const logged = (log, pattern) => (log.match(pattern) || [])[1] || null;
    const candLog = Object.values(candLogs).join('\n');
    const browsers = {reference: logged(refLog, /^browser: (.+)$/m), candidate: [...new Set([...candLog.matchAll(/^browser: (.+)$/gm)].map(m => m[1]))]};
    if (!browsers.reference || browsers.candidate.length !== 1 || browsers.candidate[0] !== browsers.reference) {
      throw new Error('Both sides must be measured by the same browser build: ' + JSON.stringify(browsers));
    }
    const count = (log, pattern) => [...log.matchAll(pattern)].reduce((sum, m) => sum + Number(m[1]), 0);
    const blocked = {reference: count(refLog, /^blocked non-GET requests to other hosts: (\d+)/gm), candidate: count(candLog, /^blocked non-GET requests to other hosts: (\d+)/gm)};
    const redacted = {reference: count(refLog, /^redacted pictures: (\d+)/gm), candidate: count(candLog, /^redacted pictures: (\d+)/gm)};
    if (redacted.reference !== PAIRS.length || redacted.candidate !== 0) throw new Error('Every original picture, and no TableRound picture, must be redacted: ' + JSON.stringify(redacted));

    const text = await exec(python, [path.join(scripts, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'),
      '--title', TITLE, '--report', path.join(out, 'report')]);
    fs.writeFileSync(path.join(out, 'layout-compare.txt'), text);
    const {pages, ...summary} = JSON.parse(await exec(python, [path.join(scripts, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'), '--json', '--no-report']));

    // Record no local paths, ports or access tokens: candidate URLs use <port>, original files <originals>, and each
    // picture path points at its byte-identical copy in report/shots/ (the working directory is temporary).
    const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const originalsUrl = new URL('file:///' + originals.split(path.sep).join('/')).href;
    const hostUrls = Object.values(hosts).map(h => h.url);
    // Case-insensitive for paths: Windows drive letters come back from the browser in either case.
    const swap = (s, needle, replacement) => s.replace(new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), () => replacement);
    const scrub = value => {
      let s = value;
      for (const url of hostUrls) s = s.split(url).join('http://127.0.0.1:<port>');
      for (const [needle, replacement] of [[originalsUrl, 'file:///<originals>'], [originals, '<originals>'], [originals.split(path.sep).join('/'), '<originals>'],
        [repo, '<repo>'], [repo.split(path.sep).join('/'), '<repo>']]) s = swap(s, needle, replacement);
      return s;
    };
    const shots = path.join(out, 'report/shots');
    const copies = new Map(fs.readdirSync(shots).map(name => [digest(path.join(shots, name)), name]));
    for (const file of ['candidate.json', 'reference.json']) {
      const data = JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));
      for (const row of Object.values(data)) {
        if (row.url) row.url = scrub(row.url);
        if (row.shot) {
          const source = path.resolve(out, row.shot);
          const copy = fs.existsSync(source) ? copies.get(digest(source)) : null;
          row.shot = copy ? 'report/shots/' + copy : null;
        }
      }
      fs.writeFileSync(path.join(out, file), JSON.stringify(data, null, 1) + '\n');
    }
    // LF like every other file of the package (the skill writes the platform newline, CRLF on Windows).
    fs.writeFileSync(path.join(out, 'layout-compare.txt'), scrub(fs.readFileSync(path.join(out, 'layout-compare.txt'), 'utf8').replace(/\r\n/g, '\n')));
    const reportHtml = path.join(out, 'report/index.html');
    let html = fs.readFileSync(reportHtml, 'utf8').replace(/\r\n/g, '\n');
    for (const url of hostUrls) html = html.split(url).join('http://127.0.0.1:&lt;port&gt;');
    fs.writeFileSync(reportHtml, scrub(html));
    const clean = log => scrub(log.trim().replace(/\r\n/g, '\n'));

    const meta = {
      schema: 'tableround.layout-evidence.v1',
      skill: 'pale-env:gui-layout-compare (skills/env/skills/gui-layout-compare, facts version 9)',
      app_version: require('../app.json').version, revision: revision(), package: packageDigest(),
      facts_logs: {reference: clean(refLog), candidate: Object.fromEntries(Object.entries(candLogs).map(([k, v]) => [k, clean(v)]))},
      browser: browsers.reference, blocked_external_writes: blocked, redacted_pictures: redacted,
      measured_at: new Date().toISOString(), viewport: {width: WIDTH, height: HEIGHT}, settle_ms: SETTLE, pass_mark: summary.pass_mark,
      host: 'runtime/web/server.cjs (public Web Host)', runtime_version: require(path.join(runtime, 'package.json')).version,
      runs: runsMeta,
      pairs: PAIRS.map(p => {
        const capture = captures.pages.find(row => row.name === p.name);
        return {name: p.name, workflow: p.workflow, score: pages[p.name]?.score ?? null, status: pages[p.name]?.status ?? null,
          candidate: {run: RUNS[p.candidate.run].run, route: p.candidate.route, state: p.candidate.state, walkthrough_steps: p.walkthrough_steps},
          reference: {what: p.what, url: p.url, state: p.state, file: '<originals>/' + p.name + '.mhtml', captured_at: capture?.captured_at || null,
            mhtml_sha256: capture?.mhtml_sha256 || null, measured: 'MHTML saved from a live GET-only session (tests/reference.cjs)'}};
      }),
      not_measured: NOT_MEASURED, summary
    };
    fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(meta, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'README.md'), readme(meta, text));
    console.log(text.trim().split('\n').filter(line => /^\S+ +[0-9.]+ +\(|^average|unscored|not measured/.test(line)).join('\n'));
    if (!summary.pass) process.exitCode = 1;
  } finally {
    for (const client of clients) await client.close().catch(() => {});
    for (const host of Object.values(hosts)) await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    fs.rmSync(work, {recursive: true, force: true});
  }
}

// The measured facts of one pair, as layout_compare.py prints them ("fact  candidate  reference  agree%").
function pairFacts(text, name) {
  const block = (text.split(/\n(?=\S)/).find(b => b.startsWith(name + ' ')) || '').split('\n');
  return block.map(line => line.match(/^\s{3}(\S.*?)\s{2,}(\S+)\s+(\S+)\s+(\d+)%/)).filter(Boolean)
    .map(m => ({fact: m[1].trim(), candidate: m[2], reference: m[3], agree: Number(m[4])}));
}

// Pairs scoring under 0.80, explained from this run's measured facts. The skill's facts (layout_facts.py): "content
// starts at" is the 5th-percentile left edge of all visible text, measured from the main area's left edge (0 here: no
// side rail is detected on either side), "content width" runs to the 95th-percentile right edge, "cells per row" counts
// the columns of text in one row of a list, "picture share" the page area covered by pictures.
const LOW_PAIRS = {
  matches: {
    intro: ['The score comes from layout facts measured on the pages, not from the pictures. The original is measured from its saved MHTML with nothing blurred; ' +
      'the blur described under "Redaction" below is applied afterwards, to the screenshot only. The blur therefore does not lower the score.', '',
    'What the blur changes is the picture a reader compares. On start.gg\'s Matches page the redaction rule (entrant and player names, avatars) covers almost every element of each set: ' +
      'the round label, both entrants, their game counts and the status. [`../reference/matches.png`](../reference/matches.png) and the report therefore show the event tabs, the search and Filters bar and ' +
      '"Displaying 1 - 15 of 65 matches", but the list itself only as grey blocks, so the side-by-side view cannot show how the two lists are built. The facts below are what the score measured, under that blur:'],
    why: {
      'content starts at': 'Where the page\'s text begins from the left. start.gg\'s 65 sets put most of its text in the list, right of its left sidebar. TableRound\'s six match cards hold less text, so the text of its left rail and league sidebar (shop name, league title, page links) makes up more of the page and pulls the 5th percentile to the left.',
      'content width': 'Mostly follows from the left edge above: TableRound\'s text begins further left, so it spans a wider run.',
      'cells per row': 'start.gg draws each set as one block, measured as one column of text; a TableRound match card is measured as several columns (round label, team letter avatars, team names with their games, status).',
      'list row height': 'start.gg\'s set block is taller than TableRound\'s match card.'
    },
    outro: 'The low agreements are in where the page\'s text begins and how a match row is divided, a difference in how each site builds the page, not a different page: both show the event\'s Matches tab with filters above one card per match (checked under "Pairs the skill asks to check"). ' +
      'A less blurred capture would make the picture easier to compare but would not change the score, and it would put entrant names into the repository, which the redaction policy avoids; the capture is kept as it is.'
  },
  leagues: {
    intro: ['Each start.gg result card shows the tournament\'s picture at its left. A Lantern Table league has no uploaded picture, so TableRound shows a letter tile with the league\'s month ("Nov") there, in the letter-avatar style start.gg uses for an entrant without a picture (implementation re-review, Must fix 2; the slot held a drawn badge before). The tile is text, not a picture, and that moves three facts:'],
    why: {
      'picture share': 'start.gg\'s cards show pictures; TableRound\'s tiles are text, so no picture is measured.',
      'content starts at': 'The month in each tile is now the leftmost text of every card, so the page\'s text begins at the tiles instead of at the card titles (with the drawn badge it began at the titles, level with start.gg).',
      'cells per row': 'The tile\'s month is one more column of text in each card.',
      'content width': 'Follows from the left edge above.'
    },
    outro: 'The page, its search band, filter chips and result cards are otherwise as before.'
  }
};

function lowScoreNotes(meta, text) {
  const out = [];
  for (const [name, note] of Object.entries(LOW_PAIRS)) {
    const pair = meta.pairs.find(p => p.name === name);
    if (!pair || pair.score == null || pair.score >= 0.8) continue;
    const facts = pairFacts(text, name);
    out.push('## Why the `' + name + '` pair scores ' + pair.score.toFixed(2), '', ...note.intro, '',
      '| Fact | TableRound | start.gg | Agree | What differs |', '| --- | ---: | ---: | ---: | --- |',
      ...facts.map(f => '| ' + f.fact + ' | ' + f.candidate + ' | ' + f.reference + ' | ' + f.agree + '% | ' + (f.agree < 80 ? (note.why[f.fact] || 'see the report') : 'close') + ' |'), '',
      note.outro, '');
  }
  return out;
}

function readme(meta, text) {
  const score = p => p.score == null ? 'unscored' : p.score.toFixed(2);
  const verdict = (text.trim().split('\n').at(-1) || '').trim();
  const commit = meta.revision.state === 'committed' ? '`' + meta.revision.commit + '`'
    : meta.revision.state === 'uncommitted' ? 'working tree on top of `' + meta.revision.parent + '` (uncommitted changes; the package digest identifies the files)'
      : 'no git (package digest identifies the files)';
  const runLine = run => '`' + run.run + '`: ' + run.seed + ', clock ' + run.virtual_now + ', account ' + run.account;
  const lines = [
    '# TableRound layout comparison', '',
    'Measured with the `pale-env:gui-layout-compare` skill from `skills/env/skills/gui-layout-compare/` (facts version 9). ' +
      'Open [`report/index.html`](report/index.html) from a checkout to see each page beside its original with the score; GitHub shows HTML as source. ' +
      'This is a layout result, not App acceptance; the GUI walkthrough is in [`../browser/`](../browser/).', '',
    '**Result:** `' + verdict + '`', '',
    '| Pair | Workflow | TableRound page (run) | Original page (measured from MHTML) | Captured (UTC) | Score |', '| --- | --- | --- | --- | --- | --- |',
    ...meta.pairs.map(p => '| `' + p.name + '` | ' + p.workflow + ' | `' + p.candidate.route + '` (`' + p.candidate.run + '`) | ' + p.reference.what + ': ' + p.reference.url + ' | ' +
      (p.reference.captured_at || '-') + ' | ' + score(p) + ' |'), '',
    '## Same state on both sides', '',
    ...meta.pairs.map(p => '- `' + p.name + '`: start.gg: ' + p.reference.state + ' TableRound: ' + p.candidate.state), '',
    ...(flags => flags.length ? ['## Pairs the skill asks to check', '',
      'When a page is more alike another reference page than its own, the skill asks to check that the pair shows the same page. Each such note and the check:', '',
      ...flags.map(f => '- `' + f.pair + '`: "' + f.note + '". ' + f.answer), ''] : ['## Pairs the skill asks to check', '', 'None: every page is most alike its own original.', ''])(skillFlags(text, PAIRS)),
    ...lowScoreNotes(meta, text),
    '## Pages without a measured original', '',
    'Following the skill, these are left out of both measurement lists and recorded here with the reason and what stands in for them. ' +
      'Help articles about these steps are not their pages and are not scored. Reviewer confirmation is asked for each N/A in `../README.md`.', '',
    '| Workflow | TableRound page | Reason | Instead |', '| --- | --- | --- | --- |',
    ...meta.not_measured.map(row => '| ' + row.workflow + ' | `' + row.page + '` | ' + row.reason + ' | ' + row.alternative + ' Steps of `../browser/walkthrough.json`: ' + row.walkthrough_steps.map(step => '`' + step + '`').join(', ') + '. |'), '',
    '## How it was measured', '',
    '- App ' + meta.app_version + ', ' + commit + '; package digest `' + meta.package.sha256 + '` over ' + meta.package.files + ' files (everything but `evidence/`).',
    '- Viewport ' + meta.viewport.width + 'x' + meta.viewport.height + ', settle time ' + meta.settle_ms + ' ms, pass mark ' + meta.pass_mark + ', facts version 9. Browser on both sides: ' + meta.browser + ' (Playwright for Python, `--browser chromium`).',
    '- Host: ' + meta.host + ', runtime ' + meta.runtime_version + ', profile sandbox, fresh temporary state. Runs: ' + meta.runs.map(runLine).join('; ') + '. Seeds are loaded through a separate Infra MCP connection before measuring; the pages are measured in the session of each run\'s access URL (`--first`).',
    '- Read-only originals: the skill\'s `layout_facts.py` runs unchanged through `tests/layout_facts_readonly.py`, which aborts any request to another host that is not GET or HEAD. Blocked during this run: ' + meta.blocked_external_writes.reference + ' on the original side, ' + meta.blocked_external_writes.candidate + ' on the TableRound side.',
    '- Redaction: the pictures of the start.gg originals (' + meta.redacted_pictures.reference + ') blur entrant and player names, event names in event lists, the venue address, every link that leaves start.gg (maps, Discord, forms, social profiles) and every photograph, avatar and background picture; the blur is applied to the picture only, after the layout facts are measured. TableRound pictures are synthetic data and not blurred.',
    '- Originals: MHTML files saved by `tests/reference.cjs` (Chromium, `Page.captureSnapshot`) in a live GET-only session: nothing clicked, typed, submitted or signed in; the cookie notice removed from the local copy, not answered. ' +
      'The MHTML files are kept outside the repository (`.artifacts/tableround-originals/`, not committed); their SHA-256 is in `run.json` and `../reference/captures.json`, with redacted first-screen screenshots in `../reference/`.',
    '- Measured at ' + meta.measured_at + '.', '',
    'Commands as run (from the repository root; `node apps/tableround/tests/layout.cjs` runs all of them after starting the two Host runs and loading their seeds). `layout_facts_readonly.py` passes its arguments to the skill\'s `layout_facts.py` unchanged:', '',
    '```sh',
    'node apps/tableround/tests/reference.cjs   # once: MHTML originals into .artifacts/tableround-originals, redacted screenshots into evidence/reference',
    'LAYOUT_PYTHON=python3 node apps/tableround/tests/layout.cjs',
    '# which runs:',
    'python3 apps/tableround/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/tableround/evidence/layout/reference.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/ref ' +
      meta.pairs.map(p => p.name + '=file:///<originals>/' + p.name + '.mhtml').join(' '),
    ...meta.runs.map(run => 'python3 apps/tableround/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts <tmp>/candidate-' + run.key + '.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/app-' + run.key +
      ' --first "http://127.0.0.1:<port>/#access=<token>" ' + meta.pairs.filter(p => p.candidate.run === run.run).map(p => p.name + '=http://127.0.0.1:<port>' + p.candidate.route).join(' ')),
    '# the two candidate files merged into apps/tableround/evidence/layout/candidate.json, then:',
    'python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/tableround/evidence/layout/reference.json apps/tableround/evidence/layout/candidate.json --title "' + TITLE + '" --report apps/tableround/evidence/layout/report > apps/tableround/evidence/layout/layout-compare.txt',
    '```', '',
    'The page URLs on the TableRound side are recorded with `<port>` because the Host picks a free port per start; the access token is not recorded. `run.json` holds the same data as this file.', ''
  ];
  return lines.join('\n');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
