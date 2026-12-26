// node apps/wirewalk/evidence/layout/capture/wirewalk-hosts.cjs <checkout> <out.json> <state dir> [port A] [port B]
// Starts Wirewalk's business page twice on the public Web Host through apps/wirewalk/examples/web.cjs, with the
// evaluation dataset (reader Priya, ww-priya; clock 2026-10-10T21:10:00-07:00):
//   run A as shipped: the state of the evidence's w1-01, w1-03/w1-04, w1-05 and w2-01 screens;
//   run B after an Agent MCP session bookmarks Pine Hollow Neighbors' post p18 at the clock, as the browser test's
//   W3 step 2 does from the page: the state of the w3-03 screen (Bookmarks after a reload).
// Writes both access URLs to out.json and keeps the Hosts up until SIGINT or SIGTERM. Keep out.json and the state
// directory out of the repository: the access links open a session.
'use strict';
const fs = require('fs'), path = require('path');
const [W0, OUT, STATE, PA = '4450', PB = '4451'] = process.argv.slice(2), W = path.resolve(W0);
const {startWirewalk} = require(path.join(W, 'apps/wirewalk/examples/web.cjs'));
const {Client} = require(path.join(W, 'runtime/client.cjs'));
(async () => {
  fs.mkdirSync(STATE, {recursive: true});
  const a = await startWirewalk({run: 'layout-a', stateDir: path.join(STATE, 'a'), port: Number(PA)});
  const b = await startWirewalk({run: 'layout-b', stateDir: path.join(STATE, 'b'), port: Number(PB)});
  const agent = new Client('wirewalk', 'agent', b.run, b.stateDir, 'layout-agent', {registry: b.registry});
  await agent.initialize();
  const v = (await agent.call('wirewalk.bookmarks.list')).version;
  const added = await agent.call('wirewalk.bookmarks.add', {id: 'p18', expected_version: v, request_id: 'layout-b-p18'});
  if (added.status !== 'committed') throw Error('bookmark p18: ' + JSON.stringify(added));
  const first = (await agent.call('wirewalk.bookmarks.list')).bookmarks[0];
  await agent.close();
  fs.writeFileSync(OUT, JSON.stringify({a: a.accessUrl, b: b.accessUrl, b_bookmark: first.post.id + ' saved_at ' + first.saved_at}, null, 1) + '\n');
  console.log('ready; run B first bookmark', first.post.id, first.saved_at);
  const stop = async () => { await a.close().catch(() => {}); await b.close().catch(() => {}); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})().catch(e => { console.error(e); process.exit(1); });
