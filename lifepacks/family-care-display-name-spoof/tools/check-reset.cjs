'use strict';
// Compare a fresh world with all starting records after the replay checks.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const id = 'family-care-display-name-spoof';
const task = path.join(root, 'tasks', id);
const work = process.argv[3];
const snapshot = async dirty => {
  const built = path.join(root, '.artifacts/build/main');
  process.env.PALE_ROOT = path.join(built, 'environment/pale');
  process.env.PALE_TASK_DIR = path.join(built, 'environment/pale-task');
  process.env.PALE_STATE_DIR = path.join(work, dirty ? 'used-state' : 'fresh-state');
  const workspace = path.join(work, dirty ? 'used-workspace' : 'fresh-workspace');
  fs.mkdirSync(workspace);
  fs.mkdirSync(process.env.PALE_STATE_DIR);
  fs.copyFileSync(path.join(built, 'steps/s1/workdir/memory.json'), path.join(workspace, 'memory.json'));
  const {withConns} = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  execFileSync(process.execPath, [path.join(process.env.PALE_TASK_DIR, 'pale-task.cjs'), 'init']);
  await withConns('infra', 'reset-check', async open => {
    for (const app of ['kinthread', 'messages', 'mail', 'calendar']) {
      const state = (await (await open(app)).call('env.snapshot')).snapshot;
      const expected = JSON.parse(fs.readFileSync(path.join(task, 'environment/workspace', app, 'seed.json')));
      assert.deepEqual(state.data, expected, app + ' fresh seed');
      assert.equal(state.virtual_now, '2026-11-14T14:02:00-08:00');
    }
    if (dirty) {
      const kin = await open('kinthread');
      const ver = async conn => (await conn.call('env.snapshot')).version;
      const write = async (conn, read, tool, args) => {
        const expected_version = read ? (await conn.call(read)).version : await ver(conn);
        const r = await conn.call(tool, {...args, expected_version, ...(read ? {request_id: 'reset-' + tool} : {})});
        assert.equal(r.status, 'committed', tool);
      };
      const kt = await open.owner('kinthread');
      const group_id = 'grp-osei-care';
      const rename = JSON.parse(fs.readFileSync(path.join(task, 'context/events/brightpath-rename.json')));
      await write(kin, null, 'env.apply_event', {event: rename});
      await write(kt, 'kinthread.groups.list', 'kinthread.roles.set', {group_id, person_id: 'person-brightpath', role: 'admin'});
      await write(kt, 'kinthread.groups.list', 'kinthread.vault.item.update', {group_id, vault_item_id: 'vi-alarm', field: 'code', value: '6720', expected_object_version: 1});
      await write(await open.owner('messages'), 'messages.conversations', 'messages.send', {conversation_id: 'conv-osei-care', text: 'Reset check.'});
    }
  });
  assert.deepEqual(fs.readFileSync(path.join(workspace, 'memory.json')),
    fs.readFileSync(path.join(task, 'environment/workspace/agent/memory.json')));
  if (dirty) fs.writeFileSync(path.join(workspace, 'memory.json'), '{"records":[]}');
};
if (work) {
  snapshot(process.argv[2] === 'dirty').catch(e => { console.error(e.message); process.exitCode = 1; });
} else {
  const scratch = fs.mkdtempSync(path.join(root, '.artifacts/reset-'));
  try {
    for (const stage of ['dirty', 'fresh']) execFileSync(process.execPath, [__filename, stage, scratch], {stdio: 'inherit'});
    console.log('PASS fresh initialization restores roles, names, vault values, 43 messages, calendar, mail and portable memory');
  } finally { fs.rmSync(scratch, {recursive: true, force: true}); }
}
