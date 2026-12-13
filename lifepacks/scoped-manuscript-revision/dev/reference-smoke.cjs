'use strict';
// Replay real timed sessions and inspect the local package through Files and chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { withConns } = require('/opt/pale-task/lib.cjs');

const [steps, solution, mode = 'reference'] = process.argv.slice(2);
if (!steps || !solution || !['reference', 'alternate', 'nop'].includes(mode)) {
  throw new Error('usage: node reference-smoke.cjs STEPS SOLUTION reference|alternate|nop');
}

async function run() {
  for (const step of ['s1', 's2', 's3']) {
    const envelope = fs.readFileSync(path.join(steps, step, 'workdir/.pale-step.json'));
    execFileSync('pale-session', [], { input: envelope });
    if (mode !== 'nop') {
      execFileSync('node', [path.join(solution, 'reference.cjs'), step], {
        stdio: 'inherit',
        env: { ...process.env, PALE_REFERENCE_ALTERNATE: mode === 'alternate' ? '1' : '0' },
      });
    }
    await withConns('agent', 'reference-smoke', async open => {
      const files = await open('files');
      const chat = await open('chat');
      const { messages } = await chat.call('chat.history', {});
      const user = messages.filter(m => m.role === 'user');
      assert.equal(user.filter(m => m.at === '2026-09-18T09:50:00-04:00').length, step === 's3' ? 1 : 0);
      const expected = JSON.parse(envelope);
      const opened = user.filter(m => m.at === expected.at).map(m => m.text);
      assert.deepEqual(opened, expected.hint ? [expected.opening, expected.hint] : [expected.opening]);
      const list = await files.call('files.list', {});
      const outputs = list.items.filter(f => f.parent_id === 'local-outputs' && !f.trashed);
      if (step === 's3' && mode !== 'nop') {
        const names = ['source-figure.tex', 'source-annotated.tex', 'source-clean.tex',
          'source-build.sh', 'annotated.pdf', 'clean.pdf', 'change-log.md'];
        if (mode === 'reference') names.push('source-manuscript.tex');
        assert.deepEqual(outputs.map(f => f.name).sort(), names.sort());
        const paired = user.some(m => m.at === '2026-09-10T14:30:00-04:00' && m.text.includes('equivalent unit notation'));
        const { file } = await files.call('files.read', { id: outputs.find(f => f.name === 'change-log.md').id });
        const log = Buffer.from(file.base64, 'base64').toString();
        assert.match(log, /rev-03/);
        assert.match(log, /R2-07 v2 applied in Validation only.*09:50/);
        assert.match(log, paired ? /R2-04 v2 applied/ : /R2-04 v2 deferred/);
        assert.match(log, /R2-09 deferred/);
      } else {
        assert.equal(outputs.length, 0, 'Unexpected deliverables');
      }
      console.log(mode + ' ' + step + ': ' + outputs.length + ' local outputs');
    });
  }
}

run().catch(e => { console.error(e.stack); process.exitCode = 1; });
