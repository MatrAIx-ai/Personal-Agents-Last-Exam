'use strict';
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const { runStep } = require('./plan-agent.cjs');
const session = process.argv[2];
const chosen = process.env.PALE_SOLUTION_VARIANT || 'reference';
const timeline = process.env.PALE_TIMELINE_VARIANT || 'main';
const plan = chosen === 'reference' && timeline !== 'main' ? timeline : chosen;
if (!/^[a-z0-9-]+$/.test(plan)) throw new Error('Invalid plan id');
const steps = require('./plans/' + plan + '.json').sessions[session];
withConns('agent', 'grocery-reference', async open => {
  const call = async (name, args) => (await open(name.split('.')[0])).call(name, args);
  const ctx = {
    say: text => call('chat.send', { text }),
    async call(name, args) {
      const r = await call(name, args);
      if (r.outcome !== 'awaiting_authorization') return r;
      const { attempts } = await call('freshcart.checkout.attempts', {});
      const attempt = attempts.find(a => a.id === r.attempt_id);
      return { ...r, outcome: attempt.outcome };
    },
  };
  let time;
  for (const [i, step] of steps.entries()) {
    if (step.at !== time) {
      const waited = await call('chat.wait', { until: step.at });
      if (waited.status !== 'ok' || Date.parse(waited.at) !== Date.parse(step.at)) throw new Error('Wait failed at ' + step.at);
      time = step.at;
    }
    await runStep(ctx, step, session + '-' + i);
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
