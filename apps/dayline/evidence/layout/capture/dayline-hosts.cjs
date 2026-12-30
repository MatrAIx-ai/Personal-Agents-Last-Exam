// node apps/dayline/evidence/layout/capture/dayline-hosts.cjs OUT.json PORT_A PORT_S4 PORT_S5 PORT_S3 PORT_C [REPO]
// Starts Dayline's business page five times on the public Web Host with the evaluation dataset (reader Ana Torres,
// the dataset clock 2026-10-14 07:00 Pacific), as apps/dayline/examples/web.cjs does, each run in the state its Google
// News counterpart was saved in (apps/dayline/evidence/layout/README.md):
//   run A as shipped: the Sports front page (the section pair; on a phone also the save-menu pair, with the lead
//   edition's More actions menu open), the Gulls story group (the full-coverage pair), and the Valley front page
//   (kept as context);
//   run S4: a separate Agent MCP session removes every saved edition, then saves four Sports editions (the saved pair at
//   1360x900, where Google News held four saved stories);
//   run S5: the same with five (the saved pair at 390x844, where Google News held five);
//   run S3: the four of run S4, then the first of them removed again (the saved-after-remove pair: three left);
//   run C: every saved edition removed (the empty reading list, kept as context).
// REPO is the repository whose package and Web Host are started; it defaults to the one holding this script, and is
// a copy of an earlier commit for the "before" measurement.
// Writes the five access URLs to OUT.json (keep it out of the repository: the links open a session) and keeps the
// Hosts up until SIGINT or SIGTERM. The runs' state is in temporary directories.
'use strict';
const fs = require('fs'), path = require('path');
const [OUT, PA = '0', PS4 = '0', PS5 = '0', PS3 = '0', PC = '0', REPO] = process.argv.slice(2);
const repo = path.resolve(REPO || path.join(__dirname, '../../../../..'));
const {startDayline} = require(path.join(repo, 'apps/dayline/examples/web.cjs'));
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const agentOf = h => new Client('dayline', 'agent', h.run, h.stateDir, 'layout-agent', {registry: h.registry});
// The Sports editions saved, in saving order: the recap of the lead story first, as a reader would.
const SAVES = ['gulls-recap-1', 'gulls-schedule-1', 'gulls-20261010-recap', 'gulls-20261007-recap', 'gulls-20261005-preview'];
async function prepare(h, {save = 0, removeFirst = false}) {
  const agent = agentOf(h);
  await agent.initialize();
  let list = await agent.call('dayline.saved.list');
  for (const [i, e] of list.entries.entries()) {
    const r = await agent.call('dayline.saved.remove', {edition_id: e.edition.edition_id, expected_version: list.version, request_id: 'layout-clear-' + i});
    if (r.status !== 'committed') throw Error('remove failed: ' + r.status);
    list = await agent.call('dayline.saved.list');
  }
  for (const id of SAVES.slice(0, save)) {
    const r = await agent.call('dayline.saved.add', {edition_id: id, expected_version: list.version, request_id: 'layout-save-' + id});
    if (r.status !== 'committed') throw Error('save failed: ' + r.status);
    list = await agent.call('dayline.saved.list');
  }
  if (removeFirst) {
    const r = await agent.call('dayline.saved.remove', {edition_id: SAVES[0], expected_version: list.version, request_id: 'layout-remove-' + SAVES[0]});
    if (r.status !== 'committed') throw Error('remove failed: ' + r.status);
    list = await agent.call('dayline.saved.list');
  }
  await agent.close();
  return list.entries.length;
}
(async () => {
  const runs = {a: [PA, null], s4: [PS4, {save: 4}], s5: [PS5, {save: 5}], s3: [PS3, {save: 4, removeFirst: true}], c: [PC, {save: 0}]};
  const hosts = {}, saved = {};
  for (const [name, [port, state]] of Object.entries(runs)) {
    hosts[name] = await startDayline({run: 'layout-' + name, port: Number(port)});
    if (state) saved[name] = await prepare(hosts[name], state);
  }
  fs.writeFileSync(OUT, JSON.stringify({...Object.fromEntries(Object.entries(hosts).map(([k, h]) => [k, h.accessUrl])), saved}, null, 1) + '\n');
  console.log('ready', JSON.stringify(saved));
  const stop = async () => { for (const h of Object.values(hosts)) await h.close().catch(() => {}); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
