'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Client } = require('../../runtime/client.cjs');

const repo = path.resolve(__dirname, '../..');
const registry = path.join(repo, 'apps.registry.json');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

test('MCP and the Files GUI produce ordered, redacted access_trace records in the task snapshot', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-browser-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const taskDir = path.join(root, 'pale-task');
  const stateDir = path.join(root, 'state');
  const privateDir = path.join(taskDir, 'private');
  fs.mkdirSync(path.join(privateDir, 'seed'), { recursive: true });
  fs.writeFileSync(path.join(privateDir, 'task.json'), JSON.stringify({
    task_id: 'browser-trace', start: '2026-11-18T09:00:00-08:00', timezone: 'America/Los_Angeles',
    apps: ['files', 'messages'], interfaces: { files: 'web', messages: 'mcp' }, sessions: [{ id: 's1', at: '2026-11-18T09:00:00-08:00' }],
  }));
  const fixture = (app, name) => read(path.join(repo, `apps/${app}/fixtures`, name));
  for (const app of ['files', 'messages']) {
    const policies = fixture(app, 'policies.json');
    // The Files scenario is read-only; this task lets the Web App create folders so a write can be traced.
    if (app === 'files') policies.scenario.allow.push('files.mkdir');
    fs.writeFileSync(path.join(privateDir, `seed/${app}.json`), JSON.stringify({
      data: fixture(app, 'minimal.json'), binding: fixture(app, 'binding.json'), policies,
    }));
  }
  const env = { ...process.env, PALE_ROOT: repo, PALE_TASK_DIR: taskDir, PALE_STATE_DIR: stateDir };
  fs.cpSync(path.join(repo, 'scripts/lifepack/image/pale-task.cjs'), path.join(taskDir, 'pale-task.cjs'));
  fs.cpSync(path.join(repo, 'scripts/lifepack/image/lib.cjs'), path.join(taskDir, 'lib.cjs'));
  for (const name of ['door', 'web-launcher.cjs']) {
    fs.cpSync(path.join(repo, 'scripts/lifepack/image', name), path.join(taskDir, name));
    fs.chmodSync(path.join(taskDir, name), 0o755);
  }
  fs.writeFileSync(path.join(privateDir, 'mcp-apps.txt'), 'messages\n');
  fs.writeFileSync(path.join(privateDir, 'web-apps.txt'), 'files\n');
  const init = spawnSync(process.execPath, [path.join(taskDir, 'pale-task.cjs'), 'init'], { env, encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  const conversation = read(path.join(stateDir, 'conversation.json'));
  conversation.session = { id: 's1', at: '2026-11-18T09:00:00-08:00', replies: [], used: {}, opened: ['s1'] };
  fs.writeFileSync(path.join(stateDir, 'conversation.json'), JSON.stringify(conversation));

  // Existing Runtime clients do not opt into the task evidence channel and remain unaffected.
  const legacy = new Client('messages', 'agent', 'task', stateDir, 'pale-business-web', { registry });
  await legacy.initialize();
  assert.equal((await legacy.call('messages.list')).status, 'ok');
  await legacy.close();
  assert.equal(fs.existsSync(path.join(stateDir, 'task/access-trace.jsonl')), false);

  // Even a spoofed MCP clientInfo name cannot change the trusted launcher-provided source.
  const direct = new Client('messages', 'agent', 'task', stateDir, 'pale-business-web', { registry, accessSource: 'mcp' });
  await direct.initialize();
  t.after(() => direct.close());
  assert.equal((await direct.call('messages.list')).status, 'ok');

  const launched = spawnSync(path.join(taskDir, 'door'), ['web', 'files'], { env, encoding: 'utf8' });
  assert.equal(launched.status, 0, launched.stderr);
  const accessUrl = launched.stdout.trim();
  const origin = new URL(accessUrl).origin;
  const token = new URL(accessUrl).hash.slice('#access='.length);
  t.after(() => {
    const pidFile = path.join(stateDir, 'task-web/pid');
    if (fs.existsSync(pidFile)) { try { process.kill(Number(fs.readFileSync(pidFile, 'utf8').trim()), 'SIGTERM'); } catch {} }
  });
  const page = await fetch(accessUrl);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Files/i);
  const session = await fetch(`${origin}/session`, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ token }),
  });
  assert.equal(session.status, 200);
  const cookie = session.headers.get('set-cookie').split(';')[0];
  const { csrf } = await session.json();
  const call = await fetch(`${origin}/api/call`, {
    method: 'POST', headers: { origin, 'content-type': 'application/json', cookie, 'x-pale-csrf': csrf },
    body: JSON.stringify({ name: 'files.list', arguments: { include_inactive: true } }),
  });
  assert.equal(call.status, 200);
  const listed = await call.json();
  assert.equal(listed.status, 'ok');
  const mkdir = await fetch(`${origin}/api/call`, {
    method: 'POST', headers: { origin, 'content-type': 'application/json', cookie, 'x-pale-csrf': csrf },
    body: JSON.stringify({ name: 'files.mkdir', arguments: { name: 'Written through the Web Host', expected_version: listed.version, request_id: 'web-write' } }),
  });
  assert.equal(mkdir.status, 200);
  const created = await mkdir.json();
  assert.equal(created.status, 'committed', JSON.stringify(created));

  // A record that is still being appended (no newline yet) is left out rather than breaking the export.
  fs.appendFileSync(path.join(stateDir, 'task/access-trace.jsonl'), '{"session":"s1","source":"mcp"');
  const snapshot = path.join(root, 'snapshot.json');
  const snap = spawnSync(process.execPath, [path.join(taskDir, 'pale-task.cjs'), 'snapshot', snapshot], { env, encoding: 'utf8' });
  assert.equal(snap.status, 0, snap.stderr);
  const trace = read(snapshot).access_trace;
  assert.equal(trace.length, 3);
  assert.deepEqual(trace.map(({ order, session, source, app, tool, virtual_time }) => ({ order, session, source, app, tool, virtual_time })), [
    { order: 1, session: 's1', source: 'mcp', app: 'messages', tool: 'messages.list', virtual_time: '2026-11-18T09:00:00-08:00' },
    { order: 2, session: 's1', source: 'web', app: 'files', tool: 'files.list', virtual_time: '2026-11-18T09:00:00-08:00' },
    { order: 3, session: 's1', source: 'web', app: 'files', tool: 'files.mkdir', virtual_time: '2026-11-18T09:00:00-08:00' },
  ]);
  assert.deepEqual(trace[2].args, { name: 'Written through the Web Host' });
  // The write made through the Web Host is in the App state that the verifier scores.
  assert.match(JSON.stringify(read(snapshot).apps.files), /Written through the Web Host/);
  assert.deepEqual(trace[0].args, {});
  assert.deepEqual(trace[1].args, { include_inactive: true });
  assert.equal(trace[0].result_summary.status, 'ok');
  assert.equal(Number.isInteger(trace[0].result_summary.count), true);
  assert.deepEqual(trace[1].result_summary, { status: 'ok', count: 2 });
  assert.doesNotMatch(JSON.stringify(trace), new RegExp(`${token}|${csrf}`));
});
