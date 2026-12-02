// node apps/dayline/evidence/layout/capture/dayline-hosts.cjs OUT.json [PORT_A] [PORT_B] [REPO]
// Starts Dayline's business page twice on the public Web Host with the evaluation dataset (reader Ana Torres, the
// dataset clock 2026-10-14 07:00 Pacific), as apps/dayline/examples/web.cjs does:
//   run A as shipped: the Valley front page and its edition menu (the section and save-menu pairs, as the
//   evidence's W1 and w3-01), the Gulls story group (the full-coverage pair, as w1-05), and the Sports front page
//   (kept as context);
//   run B after a separate Agent MCP session saves the Sports lead recap: the reading list after the save (the saved
//   pair, as w3-03).
// REPO is the repository whose package and Web Host are started; it defaults to the one holding this script, and is
// a copy of an earlier commit for the "before" measurement.
// Writes both access URLs to OUT.json (keep it out of the repository: the links open a session) and keeps the Hosts
// up until SIGINT or SIGTERM. The runs' state is in temporary directories.
'use strict';
const fs = require('fs'), path = require('path');
const [OUT, PA = '0', PB = '0', REPO] = process.argv.slice(2);
const repo = path.resolve(REPO || path.join(__dirname, '../../../../..'));
const {startDayline} = require(path.join(repo, 'apps/dayline/examples/web.cjs'));
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
(async () => {
  const a = await startDayline({run: 'layout-a', port: Number(PA)}), b = await startDayline({run: 'layout-b', port: Number(PB)});
  const agent = new Client('dayline', 'agent', b.run, b.stateDir, 'layout-agent', {registry: b.registry});
  await agent.initialize();
  const v = (await agent.call('dayline.saved.list')).version;
  const saved = await agent.call('dayline.saved.add', {edition_id: 'gulls-recap-1', expected_version: v, request_id: 'layout-save-recap'});
  await agent.close();
  fs.writeFileSync(OUT, JSON.stringify({a: a.accessUrl, b: b.accessUrl, b_save: saved.status}, null, 1) + '\n');
  console.log('ready', saved.status);
  const stop = async () => { await a.close().catch(() => {}); await b.close().catch(() => {}); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
