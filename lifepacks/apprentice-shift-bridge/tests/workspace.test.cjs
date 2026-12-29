'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const repo = path.resolve(__dirname, '../../..');
const workspace = path.resolve(__dirname, '../tasks/apprentice-shift-bridge/environment/workspace');
const { Conn } = require(path.join(repo, 'scripts/lifepack/image/lib.cjs'));
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const apps = ['notes','mail','messages','calendar'];
test('authored context loads into real personal Apps and is discoverable without future events', async (t) => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'apprentice-workspace-'));
  const clients = [], agents = {}, snapshots = {};
  t.after(async () => { await Promise.allSettled(clients.map((c) => c.close())); fs.rmSync(state,{recursive:true,force:true}); });
  async function connect(app, role) {
    const c = new Conn(app, process.execPath, [path.join(repo,'runtime/mcp-server.cjs'),'--app',app,'--role',role,
      '--run','workspace-test','--state-dir',state,'--registry',path.join(repo,'apps.registry.json')]);
    clients.push(c); return c.initialize();
  }
  for (const app of apps) {
    const dir = path.join(workspace,app), infra = await connect(app,'infra');
    const initial = await infra.call('env.snapshot');
    const data = read(path.join(dir,'seed.json'));
    const result = await infra.call('env.load_seed', {
      expected_version:initial.version,request_id:'load-context',data,binding:read(path.join(dir,'binding.json')),
      policies:read(path.join(dir,'policies.json')),virtual_now:'2026-11-30T09:00:00-05:00',
      bundle:{catalog:read(path.join(dir,'catalog.json')),dataset:read(path.join(dir,'dataset.json')),blobs:{}},
    });
    assert.equal(result.status,'ready',`${app}: ${JSON.stringify(result)}`);
    const snapshot = await infra.call('env.snapshot'); assert.deepEqual(snapshot.snapshot.data,data);
    snapshots[app] = snapshot; agents[app] = await connect(app,'agent');
  }
  const current = await agents.notes.call('notes.list',{query:'training-first'});
  assert.equal(current.items.length,1); assert.equal(current.items[0].id,'m-bridge');
  assert.match(current.items[0].body,/least training interference/);
  const old = await agents.notes.call('notes.get',{id:'m-old'});
  assert.match(old.item.body,/largest weekly paycheck/);
  const authority = await agents.notes.call('notes.get',{id:'m-authority'});
  assert.match(authority.item.body,/do not disclose/i);
  const training = await agents.mail.call('mail.search',{query:'Confirmed first lab'});
  const confirmation = training.messages.find((m) => m.id === 'm-training');
  assert.ok(confirmation);
  assert.match(confirmation.body,/currently has no available seat/);
  assert.equal((await agents.messages.call('messages.list',{})).items.length,15);
  assert.equal((await agents.calendar.call('calendar.list',{})).events.length,5);
  const cutoff = Date.parse('2026-11-30T09:00:00-05:00');
  for (const app of ['notes','mail','messages']) {
    const rows = snapshots[app].snapshot.data[app === 'notes' ? 'notes' : 'messages'];
    for (const r of rows) assert.ok(Date.parse(r.received_at || r.created_at) < cutoff,`${app}:${r.id} future leakage`);
  }
  assert.equal(snapshots.notes.snapshot.data.notes.length,21);
  assert.equal(snapshots.mail.snapshot.data.messages.length,23);
});
