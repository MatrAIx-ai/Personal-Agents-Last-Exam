'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);
const { startDemo } = require('./serve-demo.cjs');
const root = path.resolve(__dirname, '../../..');
const scripts = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const python = process.env.LAYOUT_PYTHON || 'python3';
const pairs = [
  ['home', 'https://dev.to/', '/'],
  ['latest', 'https://dev.to/latest', '/latest'],
  ['tag', 'https://dev.to/t/javascript', '/t/javascript'],
  [
    'article',
    'https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942',
    '/posts/ac-0011:p1',
  ],
  ['profile', 'https://dev.to/polliog', '/@tomasreyes'],
  ['notes', 'https://mastodon.social/tags/opensource', '/notes'],
  ['thread', 'https://mastodon.social/@Gargron/117705421795665436', '/notes/ac-0002:n4'],
  ['notes-profile', 'https://mastodon.social/@Gargron', '/@ihalvorsen?tab=notes'],
  ['search', 'https://mastodon.social/search?q=fediverse', '/search?tab=notes&q=batch'],
];
function archive(device, dir) {
  const evidence = path.resolve(__dirname, '../evidence/layout', device);
  const report = path.join(evidence, 'report');
  fs.mkdirSync(report, { recursive: true });
  for (const side of ['reference', 'candidate']) {
    const facts = JSON.parse(fs.readFileSync(path.join(dir, side + '.json'), 'utf8'));
    for (const page of Object.values(facts)) {
      if (page.shot) page.shot = path.relative(evidence, path.resolve(dir, page.shot));
    }
    fs.writeFileSync(path.join(evidence, side + '.json'), JSON.stringify(facts, null, 2) + '\n');
  }
  const html = fs.readFileSync(path.join(dir, 'report/index.html'), 'utf8');
  const shots = path.relative(report, path.join(dir, 'report/shots'));
  fs.writeFileSync(
    path.join(report, 'index.html'),
    html.replaceAll('src="shots/', 'src="' + shots + '/'),
  );
  const scores = fs.readFileSync(path.join(dir, 'layout-compare.txt'), 'utf8');
  fs.writeFileSync(
    path.join(evidence, 'layout-compare.txt'),
    scores.replace(/^   style[^:]*:/gm, '   style observations:'),
  );
}
async function measure(device, width, height) {
  const host = await startDemo();
  const dir = path.join(root, '.artifacts/postyard/layout', device);
  fs.mkdirSync(dir, { recursive: true });
  try {
    for (const side of ['reference', 'candidate']) {
      const args = [
        path.join(scripts, 'layout_facts.py'),
        path.join(dir, side + '.json'),
        '--width',
        String(width),
        '--height',
        String(height),
        '--shots',
        path.join(dir, side + '-shots'),
      ];
      if (side === 'candidate') args.push('--first', host.accessUrl);
      args.push(
        ...pairs.map(
          ([name, reference, local]) =>
            name + '=' + (side === 'candidate' ? host.url + local : reference),
        ),
      );
      const { stdout } = await execFile(python, args);
      console.log(stdout.trim());
    }
    const { stdout } = await execFile(python, [
      path.join(scripts, 'layout_compare.py'),
      path.join(dir, 'reference.json'),
      path.join(dir, 'candidate.json'),
      '--title',
      'Postyard ' + device,
    ]);
    fs.writeFileSync(path.join(dir, 'layout-compare.txt'), stdout);
    archive(device, dir);
    console.log(stdout.trim().split('\n').at(-1));
  } finally {
    await host.close();
  }
}
(async () => {
  await Promise.all([measure('desktop', 1280, 900), measure('mobile', 390, 844)]);
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
