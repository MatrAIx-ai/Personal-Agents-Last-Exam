'use strict';
// Runs inside the task image as "agent", with no access to verifier state.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {withConns} = require('/opt/pale-task/lib.cjs');
const [session] = process.argv.slice(2);
const calls = JSON.parse(fs.readFileSync(0, 'utf8'));
withConns('agent', 'reunion-replay', async open => {
  for (const entry of calls) {
    assert.equal(entry.session, session);
    const [app] = entry.tool.split('.');
    assert.ok(['mail','notes','files','calendar','messages','contacts','tasks','chat'].includes(app));
    const reply = await (await open(app)).call(entry.tool, entry.args);
    assert.ok(reply && !reply.error);
    assert.equal(reply.status, entry.status);
    assert.equal(reply.id, entry.id);
  }
  console.log('Replayed ' + calls.length + ' calls in ' + session);
}).catch(error => {console.error(error); process.exitCode = 1;});
