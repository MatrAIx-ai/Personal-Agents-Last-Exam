'use strict';
// scripts/start-history.cjs: the whole history in a run of its own, for the web pages. It starts the public Core as a
// separate stdio process, so it needs the public checkout beside this package (or PALE_RUNTIME_ROOT).
// From apps/porchswap:  npm run test:start-history
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = locateRuntime();
const skip = runtime ? false : 'the public runtime is not beside this package';
const history = require('../fixtures/history.json');
const minimal = require('../fixtures/minimal.json');
const registry = path.join(appDir, 'web.registry.json');
const script = path.join(appDir, 'scripts/start-history.cjs');

const stateDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'porchswap-history-'));
async function snapshot(run, dir, initialProfile) {
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const infra = new Client('porchswap', 'infra', run, dir, 'porchswap-history-test', { registry, ...(initialProfile ? { initialProfile } : {}) });
  try { await infra.initialize(); return await infra.call('env.snapshot'); } finally { await infra.close(); }
}
const cli = (...args) => new Promise(resolve => execFile(process.execPath, [script, ...args], { cwd: path.dirname(runtime) }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr })));

test('the history loads into a run of its own, at its end, and reads back as the pages read it', { skip }, async () => {
  const { loadHistory } = require('../scripts/start-history.cjs');
  const dir = stateDir();
  try {
    const info = await loadHistory({ stateDir: dir });
    assert.equal(info.run, 'porchswap-history');
    assert.equal(info.seeded, true);
    assert.equal(info.listings, 255);
    assert.equal(info.now, '2026-12-31T22:00:00-08:00');
    assert.equal(info.mine, history.listings.filter(l => l.seller_id === history.account.member_id).length);
    const snap = await snapshot('porchswap-history', dir);
    assert.deepEqual(snap.snapshot.data, history);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a run that already holds the history is started as it was left, without loading it again', { skip }, async () => {
  const { loadHistory } = require('../scripts/start-history.cjs');
  const dir = stateDir();
  try {
    await loadHistory({ stateDir: dir });
    const before = (await snapshot('porchswap-history', dir)).version;
    const again = await loadHistory({ stateDir: dir });
    assert.equal(again.seeded, false);
    assert.deepEqual((await snapshot('porchswap-history', dir)).version, before);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a run that holds the package seed is refused without --reset, unchanged, and replaced with --reset', { skip }, async () => {
  const { loadHistory, holdsHistory } = require('../scripts/start-history.cjs');
  const dir = stateDir();
  try {
    const first = await snapshot('porchswap-web', dir, 'sandbox');   // what the Host's own run holds when it starts
    assert.equal(first.snapshot.data.listings.length, minimal.listings.length);
    assert.equal(holdsHistory(first.snapshot.data, history), false);
    await assert.rejects(loadHistory({ run: 'porchswap-web', stateDir: dir }), e => e.refusal === true && /nothing was changed/.test(e.message) && /--reset/.test(e.message));
    const after = await snapshot('porchswap-web', dir);
    assert.deepEqual(after.version, first.version);
    assert.equal(after.snapshot.data.listings.length, minimal.listings.length);
    const replaced = await loadHistory({ run: 'porchswap-web', stateDir: dir, reset: true });
    assert.equal(replaced.seeded, true);
    assert.equal(holdsHistory((await snapshot('porchswap-web', dir)).snapshot.data, history), true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the command line prints what it loaded and the Host command, and a refusal is a message with exit code 1', { skip }, async () => {
  const dir = stateDir();
  try {
    const ok = await cli('--seed-only', '--state-dir', dir);
    assert.equal(ok.code, 0, ok.stderr);
    const said = JSON.parse(ok.stdout);
    assert.equal(said.history_listings, 255);
    assert.equal(said.seeded, true);
    assert.match(said.web_command, /^node runtime\/web\/server\.cjs --app porchswap --registry apps\/porchswap\/web\.registry\.json --run porchswap-history --profile sandbox --state-dir /);
    await snapshot('porchswap-web', dir, 'sandbox');
    const refused = await cli('--seed-only', '--state-dir', dir, '--run', 'porchswap-web');
    assert.equal(refused.code, 1);
    assert.match(refused.stderr, /^Run porchswap-web already holds other records \(40 listings, not the history\); nothing was changed\./);
    const wrong = await cli('--seed-only', '--as-of', '2026-03-01');
    assert.equal(wrong.code, 1);
    assert.match(wrong.stderr, /^Usage: /);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
