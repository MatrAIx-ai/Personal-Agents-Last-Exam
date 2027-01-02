'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const execute = promisify(require('node:child_process').execFile);
const root = path.resolve(__dirname, '../../..');
const skill = 'skills/env/skills/gui-layout-compare/scripts';
const python = process.env.LAYOUT_PYTHON || '/tmp/pale-postyard-venv/bin/python';
const destination = path.join(root, 'apps/postyard/evidence/layout');
const pairs = [
  ['home', 'https://dev.to/', '/'],
  ['latest', 'https://dev.to/latest', '/latest'],
  ['top', 'https://dev.to/top/week', '/top'],
  ['tag', 'https://dev.to/t/devops', '/t/devops'],
  [
    'article',
    'https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942',
    '/posts/ac-0011:p1',
  ],
  ['profile', 'https://dev.to/polliog', '/@tomasreyes'],
  ['search', 'https://dev.to/search?q=devops', '/search?q=devops&tab=posts'],
  ['notes', 'https://mastodon.social/tags/opensource', '/notes'],
  ['thread', 'https://mastodon.social/@Gargron/117705421795665436', '/notes/ac-0004:n6'],
  ['people', 'https://mastodon.social/search?q=rust&type=accounts', '/search?q=in&tab=people'],
];
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
async function run(command, args, cwd = root) {
  const { stdout } = await execute(command, args, { cwd, maxBuffer: 8 * 1024 * 1024 });
  return stdout.trim();
}
async function measure(name, width, height, checkout, output) {
  const { startDemo } = require(path.join(checkout, 'apps/postyard/scripts/serve-demo.cjs'));
  const host = await startDemo();
  const dir = path.join(output, name);
  fs.mkdirSync(dir, { recursive: true });
  const commands = [];
  const captures = {};
  const excluded = [];
  try {
    for (const side of ['reference', 'candidate']) {
      const file = side + '.json';
      const args = [
        file,
        '--width',
        String(width),
        '--height',
        String(height),
        '--settle-ms',
        '4000',
        '--shots',
        side + '-shots',
      ];
      const local = side === 'candidate';
      if (local) args.push('--first', host.accessUrl);
      else args.push('--click', 'article=Dismiss billboard');
      const addresses = pairs.map(([key, url, route]) => key + '=' + (local ? host.url + route : url));
      console.log(
        await run(python, [path.join(checkout, skill, 'layout_facts.py'), ...args, ...addresses], dir),
      );
      commands.push(
        '"$LAYOUT_PYTHON" "$S/layout_facts.py" ' +
          args
            .map((x) => (x === host.accessUrl ? '"$ACCESS"' : x.includes(' ') ? '"' + x + '"' : x))
            .join(' ') +
          ' ' +
          addresses.map((a) => '"' + a.replace(host.url, '$BASE') + '"').join(' '),
      );
      const facts = read(path.join(dir, file));
      if (!local && facts.article?.measurement_error?.startsWith('no visible control named')) {
        const retry = [
          'article-only.json',
          ...args.slice(1, args.indexOf('--click')),
          addresses.find((a) => a.startsWith('article=')),
        ];
        console.log(await run(python, [path.join(checkout, skill, 'layout_facts.py'), ...retry], dir));
        facts.article = read(path.join(dir, 'article-only.json')).article;
        save(path.join(dir, file), facts);
        fs.unlinkSync(path.join(dir, 'article-only.json'));
        commands.push(
          '"$LAYOUT_PYTHON" "$S/layout_facts.py" ' + retry.join(' '),
          `"$LAYOUT_PYTHON" -c 'import json; p="reference.json"; data=json.load(open(p)); data.update(json.load(open("article-only.json"))); json.dump(data, open(p, "w"), indent=2)'`,
        );
      }
      for (const [key, value] of Object.entries(facts)) {
        if (!local && value.url !== pairs.find(([name]) => name === key)[1]) {
          throw Error('The public ' + key + ' capture opened a different URL: ' + value.url);
        }
        if (!value.shot) continue;
        const picture = path.join(dir, value.shot);
        if (!local) captures[key] = fs.statSync(picture).mtime.toISOString();
        if (fs.statSync(picture).size > 600000) {
          await run('python3', [
            '-c',
            [
              'from PIL import Image',
              'import sys, os',
              'p = sys.argv[1]',
              'im = Image.open(p).convert("RGB")',
              'while os.stat(p).st_size > 600000:',
              ' im = im.resize((int(im.width * .9), int(im.height * .9)), Image.Resampling.LANCZOS)',
              ' im.save(p, quality=82)',
            ].join('\n'),
            picture,
          ]);
        }
      }
    }
    const compare = [
      path.join(checkout, skill, 'layout_compare.py'),
      'reference.json',
      'candidate.json',
    ];
    const inspect = async () =>
      JSON.parse(await run(python, [...compare, '--json', '--no-report'], dir));
    const first = await inspect();
    const facts = Object.fromEntries(
      ['reference', 'candidate'].map((side) => [side, read(path.join(dir, side + '.json'))]),
    );
    if (name === 'desktop') {
      for (const [key, page] of Object.entries(first.pages)) {
        const count = page.rows.filter((row) => row.agree !== null).length;
        if (page.score !== null && count < 8) {
          excluded.push({ key, count, score: page.score });
          for (const side of Object.keys(facts)) delete facts[side][key];
        }
      }
      for (const side of Object.keys(facts)) save(path.join(dir, side + '.json'), facts[side]);
    }
    const title = 'Postyard ' + (name === 'desktop' ? 'desktop' : 'mobile supplementary comparison');
    const reportArgs = ['--title', title, '--report', 'report'];
    const comparison = await run(python, [...compare, ...reportArgs], dir);
    const result = await inspect();
    const count = result.scored_pages;
    const verdict = name === 'desktop' ? (count < 3 ? 'incomplete' : result.status) : 'supplementary';
    fs.writeFileSync(
      path.join(dir, 'layout-compare.txt'),
      comparison.replace(/^   style[^:]*:/gm, '   style observations:') +
        '\n\nReview result ' +
        verdict +
        '.\n',
    );
    commands.push(
      '"$LAYOUT_PYTHON" "$S/layout_compare.py" reference.json candidate.json --title "' +
        title +
        '" --report report',
    );
    const report = path.join(dir, 'report/index.html');
    let html = fs.readFileSync(report, 'utf8');
    for (const [key, page] of Object.entries(result.pages)) {
      if (page.score === null) continue;
      const section = html.split('id="' + key + '"')[1];
      const pictures = [...section.matchAll(/<img[^>]+src="([^"]+)"/g)].slice(0, 2);
      for (const [i, side] of ['reference', 'candidate'].entries()) {
        const original = path.join(dir, 'report', pictures[i][1]);
        const relative = 'shots/' + side + '-' + key + '.jpg';
        fs.renameSync(original, path.join(dir, 'report', relative));
        html = html.replace(pictures[i][1], relative);
        facts[side][key].shot = 'report/' + relative;
      }
    }
    for (const side of Object.keys(facts)) {
      // Preserve either available picture of a failed pair.
      for (const [key, value] of Object.entries(facts[side])) {
        if (value.shot && !value.shot.startsWith('report/')) {
          const relative = 'report/shots/' + side + '-' + key + '.jpg';
          fs.copyFileSync(path.join(dir, value.shot), path.join(dir, relative));
          value.shot = relative;
        }
      }
      save(path.join(dir, side + '.json'), facts[side]);
      fs.rmSync(path.join(dir, side + '-shots'), { recursive: true });
    }
    if (verdict === 'supplementary' || (count < 3 && result.complete)) {
      html = html.replace(
        /(<div class="big )(?:good|bad|warn)(">)(?:Pass|Fail|Incomplete)/,
        '$1warn$2' + (name === 'desktop' ? 'Incomplete' : 'Supplementary'),
      );
    }
    fs.writeFileSync(report, html);
    return { name, width, height, captures, commands, result, excluded, verdict };
  } finally {
    await host.close();
  }
}
async function main() {
  const head = await run('git', ['rev-parse', 'HEAD']);
  const statusArgs = [
    'status',
    '--porcelain',
    '--untracked-files=all',
    '--',
    'apps/postyard',
    ':(exclude)apps/postyard/evidence/**',
  ];
  const sourceStatus = await run('git', statusArgs);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'postyard-layout-'));
  const checkout = path.join(scratch, 'checkout');
  const output = path.join(scratch, 'layout');
  await run('git', ['worktree', 'add', '--quiet', '--detach', checkout, head]);
  try {
    const changes = await run('git', statusArgs, checkout);
    if (changes) throw Error('The measurement checkout contains changes under apps/postyard.');
    const stamp = new Date().toISOString();
    const completed = await Promise.allSettled([
      measure('desktop', 1280, 900, checkout, output),
      measure('mobile-390', 390, 844, checkout, output),
    ]);
    for (const item of completed) if (item.status === 'rejected') throw item.reason;
    const runs = completed.map((item) => item.value);
    const lines = [
      '# Postyard layout comparison',
      '',
      'App commit `' +
        head +
        '`. The candidate ran from a detached checkout of this commit. The tree under apps/postyard was clean apart from evidence/ (git status returned no entries).',
      '',
      sourceStatus
        ? 'Uncommitted paths under apps/postyard outside the evidence directory included ' +
          sourceStatus
            .split('\n')
            .map((line) => '`' + line.trim() + '`')
            .join(', ') +
          '. These files were outside the measurement checkout.'
        : 'The source workspace was also clean under apps/postyard apart from evidence/.',
      '',
      'Host ' +
        read(path.join(checkout, 'runtime/package.json')).version +
        ', ' +
        (await run('google-chrome', ['--version'])) +
        ', ' +
        (await run(python, ['--version'])) +
        ', Python Playwright ' +
        (await run(python, [
          '-c',
          'from importlib.metadata import version; print(version("playwright"))',
        ])) +
        '.',
      '',
      'Started ' +
        stamp +
        '. Device scale factor 1, settle time 4000 ms. Each viewport used a fresh gui-demo seed, sandbox account Tomás Reyes (@tomasreyes, ac-0001), run postyard-demo.',
      '',
      'Open the HTML reports from a checkout. GitHub displays their source. The 13 structure rows come from LAYOUT in layout_compare.py. A row counts when either side has the structure. Desktop measurement requires at least eight rows per pair and at least three pairs. The score threshold is 0.50.',
      '',
      'The signed-out Mastodon profile exposes five structures. Its notes-profile pairing is N/A. The DEV profile comparison covers the profile workflow. The public hashtag stream supplies a reference for reading notes. The personal timeline and composer require a Mastodon account.',
    ];
    for (const r of runs) {
      lines.push(
        '',
        '## ' + r.width + ' × ' + r.height,
        '',
        '[Open the report](' + r.name + '/report/index.html).',
        '',
        '| Pair | Postyard route | Public reference | Structures compared | Score |',
        '| --- | --- | --- | ---: | ---: |',
      );
      for (const [key, url, route] of pairs) {
        const p = r.result.pages[key],
          ex = r.excluded.find((v) => v.key === key);
        lines.push(
          '| ' +
            [
              key,
              '`' + route + '`',
              '[' + url + '](' + url + ')',
              (p ? p.rows.filter((x) => x.agree !== null).length : ex.count) + ' of 13',
              p
                ? (p.score?.toFixed(2) ?? 'Unscored')
                : 'N/A (' + ex.score.toFixed(2) + ' on fewer than eight structures)',
            ].join(' | ') +
            ' |',
        );
      }
      lines.push(
        '',
        'Average ' +
          (r.result.average?.toFixed(2) ?? 'unavailable') +
          ' over ' +
          r.result.scored_pages +
          ' pairs. Review result **' +
          r.verdict +
          '**.',
      );
      if (r.name !== 'desktop')
        lines.push(
          '',
          'The 390 px run is supplementary. By the review bar it does not count as a measurement. The per-pair counts above include structures present on either side.',
        );
    }
    lines.push(
      '',
      '## Reference captures',
      '',
      'Every reference came from a live, signed-out public page. The article capture uses the page’s own dismissal control when DEV displays its sign-in invitation. No MHTML was saved. Nothing was masked. The pictures show public posts by real accounts as they appeared at capture time.',
      '',
      '| Page | Source URL | Desktop capture (UTC) | Mobile capture (UTC) | Access | Mask |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const [key, url] of pairs)
      lines.push(
        '| ' +
          [
            key,
            url,
            ...runs.map((r) => r.captures[key] || 'Capture failed'),
            'Signed-out public page',
            'Nothing',
          ].join(' | ') +
          ' |',
      );
    lines.push(
      '',
      '## Reproduction',
      '',
      'Run the comparison from the repository root.',
      '',
      '```sh',
      'LAYOUT_PYTHON=/tmp/pale-postyard-venv/bin/python node apps/postyard/scripts/compare-layout.cjs',
      '```',
      '',
      'For the individual commands, check out the App commit above and start a fresh Host with `npm --prefix apps/postyard run demo` for each viewport. Set ACCESS to its printed access URL and BASE to its origin. Keep the access fragment private. Set S to the absolute path of `' +
        skill +
        '` and LAYOUT_PYTHON to the interpreter above. Run each group from its own empty directory. The script applies the desktop coverage rule before scoring and packages the report pictures.',
    );
    for (const r of runs) lines.push('', '### ' + r.name, '', '```sh', ...r.commands, '```');
    fs.writeFileSync(path.join(output, 'README.md'), lines.join('\n') + '\n');
    fs.rmSync(destination, { recursive: true, force: true });
    fs.cpSync(output, destination, { recursive: true });
    for (const r of runs) console.log(r.name, r.verdict, r.result.average, r.excluded);
  } finally {
    await run('git', ['worktree', 'remove', '--force', checkout]);
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
