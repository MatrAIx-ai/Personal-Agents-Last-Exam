'use strict';
// One of the sweep's helpers (sweep.cjs forks it): its own Host, browser and run on its own ports, sweeping the pages it is
// given one at a time. It tells its parent what it found and writes nothing.
const {kit, setup, teardown} = require('./kit.cjs');
const {sweepContext} = require('./sweep-context.cjs');
const {plan, sweepOne} = require('./sweep.cjs');

(async () => {
  await setup();
  const ctx = sweepContext(), {p, specs} = await plan(ctx);
  process.on('message', async job => {
    if (job.stop) { await p.close(); await teardown(); process.disconnect(); return; }
    try { process.send({label: job.label, ...await sweepOne(ctx, p, specs.find(s => s.label === job.label), job), errors: kit.pages.flatMap(x => x.visitwise.errors.splice(0)), strays: kit.pages.flatMap(x => x.visitwise.strays.splice(0))}); }
    catch (e) { process.send({label: job.label, crashed: String(e.stack || e)}); }
  });
  process.send({ready: true});
})().catch(e => { process.send({crashed: String(e.stack || e)}); process.exit(1); });
