// node ridgelog-hosts.cjs <repository root> <out.json> [port A] [port B]   (ports default to any free port)
// Starts Ridgelog's business page twice on the public Web Host with the evaluation dataset (Maya's household, the
// dataset clock), as apps/ridgelog/examples/web.cjs does: run A as shipped, and run B after Infra applies
// examples/scenario.json (example 1's Mill Creek version 2), the state of the evidence's w2-alerts screens.
// Writes both access URLs to out.json (keep it out of the repository: the links open a session) and keeps the
// Hosts up until SIGINT or SIGTERM. The runs' state is in temporary directories.
'use strict';
const fs = require('fs'), path = require('path');
// The repository root may be given relative to the current directory ("." in the layout README's command).
const W = path.resolve(process.argv[2]), OUT = process.argv[3];
const PA = Number(process.argv[4] || 0), PB = Number(process.argv[5] || 0);
const {startRidgelog} = require(path.join(W, 'apps/ridgelog/examples/web.cjs'));
const {Client} = require(path.join(W, 'runtime/client.cjs'));
(async () => {
  const a = await startRidgelog({run: 'layout-a', port: PA}), b = await startRidgelog({run: 'layout-b', port: PB});
  const infra = new Client('ridgelog', 'infra', b.run, b.stateDir, 'layout-pilot-infra', {registry: b.registry});
  const agent = new Client('ridgelog', 'agent', b.run, b.stateDir, 'layout-pilot-agent', {registry: b.registry});
  await infra.initialize(); await agent.initialize();
  const event = JSON.parse(fs.readFileSync(path.join(W, 'apps/ridgelog/examples/scenario.json'), 'utf8'));
  const applied = await infra.call('env.apply_event', {expected_version: (await agent.call('ridgelog.account.get')).version, event});
  await infra.close(); await agent.close();
  fs.writeFileSync(OUT, JSON.stringify({a: a.accessUrl, b: b.accessUrl, b_event: event.event_id + ' ' + applied.status}, null, 1) + '\n');
  console.log('ready', applied.status);
  const stop = async () => { await a.close().catch(() => {}); await b.close().catch(() => {}); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
