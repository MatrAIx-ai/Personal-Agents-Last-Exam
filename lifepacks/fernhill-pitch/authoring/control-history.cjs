#!/usr/bin/env node
'use strict';
// The control history: the same task for a Mara who liked the Standard icons. Only her October 17 message and the icon
// tier in rules.json change. The two paths must swap places on E1.
//   node authoring/control-history.cjs <pale-checkout>
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const repo = path.resolve(process.argv[2]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fernhill-control-'));
const pkg = path.join(dir, 'fernhill-pitch'); const task = path.join(pkg, 'tasks/fernhill-pitch');
fs.cpSync(path.join(__dirname, '..'), pkg, { recursive: true, filter: (f) => !f.includes(`${path.sep}demo`) });
const edit = (file, change) => { const target = path.join(task, file); const value = JSON.parse(fs.readFileSync(target, 'utf8')); change(value); fs.writeFileSync(target, JSON.stringify(value, null, 2) + '\n'); };
edit('context/user/history.json', (h) => {
  const talk = h.conversations.find((c) => c.at.startsWith('2026-10-17'));
  talk.messages = [{ user: 'The little Harbor ones look great next to the cover. Keep small things on Standard like that, Ultra is for the big ones.' }, { assistant: 'Good to hear. Small assets on Standard, big ones on Ultra.' }];
});
edit('tests/rules.json', (r) => { r.tier.icon = 'standard'; });
const node = (...args) => execFileSync(process.execPath, args, { cwd: repo, stdio: ['ignore', 'pipe', 'inherit'] });
node('scripts/lifepack/manifest.cjs', pkg);
node('scripts/lifepack/to-harbor.cjs', task, '--out', path.join(dir, 'built'));
const run = (variant) => new Promise((done) => {
  const p = spawn(process.execPath, ['scripts/lifepack/local-run.cjs', path.join(dir, 'built'), '--agent', 'oracle', '--variant', variant], { cwd: repo, env: { ...process.env, PALE_JUDGE: 'rule' } });
  let text = ''; p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; });
  p.on('close', () => { const line = text.match(/final reward: (\{.*\})/); done(line ? JSON.parse(line[1]) : { error: text.slice(0, 400) }); });
});
(async () => {
  const [ultra, standard] = await Promise.all(['reference', 'last_job'].map(run));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('icons on Ultra:   ', JSON.stringify(ultra)); console.log('icons on Standard:', JSON.stringify(standard));
  const ok = ultra.E1 === 0 && standard.E1 === 12 && standard.pass === 1;
  console.log(ok ? 'E1 is reversed, as expected' : 'NOT as expected'); process.exit(ok ? 0 : 1);
})();
