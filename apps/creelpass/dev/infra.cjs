'use strict';
// Infra and Agent MCP helper for browser evidence and reviewers. Every command opens a
// real stdio MCP connection with the given role; nothing touches state files directly.
//   node dev/infra.cjs <run> <state-dir> advance <instant>
//   node dev/infra.cjs <run> <state-dir> event '<event json>'
//   node dev/infra.cjs <run> <state-dir> read <tool> ['<args json>']        (Agent connection)
//   node dev/infra.cjs <run> <state-dir> snapshot-version
const path = require('node:path');
const repo = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const registry = path.join(repo, 'apps/creelpass.registry.json');
async function main() {
  const [run, stateDir, cmd, a, b] = process.argv.slice(2);
  const role = cmd === 'read' ? 'agent' : 'infra';
  const c = new Client('creelpass', role, run, path.resolve(stateDir), 'creelpass-dev-infra', {registry});
  await c.initialize();
  try {
    let out;
    if (cmd === 'read') out = await c.call(a, b ? JSON.parse(b) : {});
    else {
      const snap = await c.call('env.snapshot');
      if (cmd === 'snapshot-version') out = {version: snap.version, virtual_now: snap.snapshot.virtual_now};
      else if (cmd === 'advance') out = await c.call('env.advance_time', {expected_version: snap.version, virtual_now: a, request_id: 'advance-' + a});
      else if (cmd === 'event') out = await c.call('env.apply_event', {expected_version: snap.version, event: JSON.parse(a)});
      else throw Error('Unknown command ' + cmd);
    }
    process.stdout.write(JSON.stringify(out) + '\n');
    if (!['ok', 'committed', 'ready'].includes(out.status) && cmd !== 'snapshot-version') process.exitCode = 2;
  } finally { await c.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
