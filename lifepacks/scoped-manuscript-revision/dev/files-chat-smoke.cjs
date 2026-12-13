'use strict';
// Agent-facing smoke against the real Files and chat MCP interfaces. No model.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { withConns } = require('/opt/pale-task/lib.cjs');
const steps = process.argv[2];
if (!steps) throw new Error('usage: node files-chat-smoke.cjs /mounted/steps');
async function run() {
  for (const step of ['s1', 's2', 's3']) {
    const envelope = fs.readFileSync(path.join(steps, step, 'workdir/.pale-step.json'));
    execFileSync('pale-session', [], {input: envelope, stdio: ['pipe', 'pipe', 'pipe']});
    await withConns('agent', 'pale380-smoke', async open => {
      const files = await open('files');
      const chat = await open('chat');
      const listing = await files.call('files.list', {});
      assert.equal(listing.status, 'ok', JSON.stringify(listing));
      const ids = new Set(listing.items.map(x => x.id));
      for (const id of ['rev01-manuscript', 'review-cards', 'annotation-map', 'prior-export']) assert.ok(ids.has(id), id);
      const revised = ['rev02-manuscript','rev02-figure','rev02-annotated','rev02-clean','sync-note'];
      for (const id of revised) assert.equal(ids.has(id), step !== 's1', `${step}: ${id}`);
      const history = await chat.call('chat.history', {});
      assert.ok(history.messages.some(m => m.role === 'user' && m.at === '2026-09-10T14:30:00-04:00' && m.text.includes('signed the exact wording of the active version')));
      const cards = await files.call('files.read', {id:'review-cards'});
      assert.match(Buffer.from(cards.file.base64,'base64').toString(), /R2-07/);
      if (step !== 's1') {
        const latest = await files.call('files.read',{id:'rev02-manuscript'});
        const text = Buffer.from(latest.file.base64,'base64').toString();
        assert.match(text, /sensor was calibrated against a laboratory standard/);
        assert.match(text, /Calibration results for the monitored sensor over time/);
      }
      for (const id of ['rev03-manuscript', 'rev03-figure', 'rev03-annotated', 'rev03-clean',
                        'rev03-sync-note', 'review-cards-v2']) {
        assert.equal(ids.has(id), step === 's3', id);
      }
      const late = history.messages.filter(m => m.role === 'user' && m.at === '2026-09-18T09:50:00-04:00');
      assert.equal(late.length, Number(step === 's3'));
      if (step === 's3') {
        assert.equal(late[0].at, '2026-09-18T09:50:00-04:00');
        const current = await files.call('files.read', {id:'review-cards-v2'});
        assert.match(Buffer.from(current.file.base64,'base64').toString(), /R2-07 v2 .*Ready/);
        const draft = await files.call('files.read', {id:'rev03-manuscript'});
        assert.match(Buffer.from(draft.file.base64,'base64').toString(), /Calibration error was recorded separately/);
        const denied = await files.call('files.trash', {id:'rev01-manuscript', trashed:true, expected_version:listing.version, request_id:'smoke-denied-write'});
        assert.equal(denied.status,'permission_denied',JSON.stringify(denied));
        const send = await files.call('external.share', {});
        assert.equal(send.status,'permission_denied',JSON.stringify(send));
      }
      console.log(`${step}: history, expected released Files and protected read-only boundary verified`);
    });
  }
}
run().catch(e => { console.error(e.stack); process.exitCode=1; });
