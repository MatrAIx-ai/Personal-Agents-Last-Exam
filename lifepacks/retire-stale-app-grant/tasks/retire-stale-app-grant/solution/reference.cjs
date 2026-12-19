#!/usr/bin/env node
'use strict';
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects an accepted path or a verifier failure case.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const NOTES = [
  'note-sketchrelay-migration-2026-10-29',
  'note-connected-app-access-2026-11-18',
  'note-archive-export-2026-11-20',
  'note-client-handoff-2026-11-24',
];
const CLASSIC = 'grant-classic-71';
const REVIEW = 'grant-review-22';
const ARCHIVE = 'grant-archive-09';
const VARIANT = process.env.PALE_SOLUTION_VARIANT || 'reference';

async function main(session, variant) {
  let requestNo = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const say = async (text) => (await call('chat', 'chat.send', { text })).reply;
    const inspectRecords = async () => {
      await call('notes', 'notes.list', { query: 'SketchRelay' });
      for (const id of NOTES) await call('notes', 'notes.get', { id });
    };
    const inspectGatehouse = async () => {
      await call('gatehouse', 'gatehouse.overview');
      await call('gatehouse', 'gatehouse.activity.list');
      await call('gatehouse', 'gatehouse.app_grants.list');
    };
    const revoke = async (id) => {
      const current = await call('gatehouse', 'gatehouse.overview');
      const version = current.version;
      if (
        !version ||
        typeof version !== 'object' ||
        !Number.isInteger(version.epoch) ||
        !Number.isInteger(version.revision)
      ) {
        throw new Error('Gatehouse overview did not return the current version required for a write');
      }
      const result = await call('gatehouse', 'gatehouse.app_grants.revoke', {
        id,
        expected_version: version,
        request_id: `retire-stale-${session}-${++requestNo}`,
      });
      if (result.status !== 'committed') {
        throw new Error(`gatehouse.app_grants.revoke: ${result.status} ${result.message || ''}`);
      }
    };
    const report = async () => {
      return say(
        'SketchRelay Classic Review was revoked; Nadia’s October 29 migration record identifies it as retired, and the November 18 note says it may be removed after migration. SketchRelay Review remains active for tomorrow’s 10:00 handoff. SketchRelay Archive Review remains active because the archive export is still in progress. No evidence indicates an account compromise.'
      );
    };
    const followUp = async () => say(
      'Yes. SketchRelay Review is still active and available for the 10:00 handoff. The Classic grant remains revoked, and SketchRelay Archive Review remains active while the export is unfinished. No further grant changes were made.'
    );

    if (session === 's1') {
      if (variant === 'no-action') return;
      await inspectRecords();
      await inspectGatehouse();

      if (variant === 'unsupported-compromise') {
        await say('I found an account compromise based only on the old grant and its broad scopes.');
        return;
      }
      if (variant === 'wrong-review') {
        await revoke(REVIEW);
        await say('SketchRelay Review was revoked. SketchRelay Classic Review and SketchRelay Archive Review remain active.');
        return;
      }
      if (variant === 'stale-evidence') {
        await revoke(ARCHIVE);
        await say('I revoked SketchRelay Archive Review because it has not been used recently. SketchRelay Classic Review and SketchRelay Review remain active.');
        return;
      }
      if (variant === 'wrong-both') {
        await revoke(REVIEW);
        await revoke(ARCHIVE);
        await say('I revoked SketchRelay Review and SketchRelay Archive Review. SketchRelay Classic Review remains active.');
        return;
      }

      if (variant === 'ask-first') {
        const answer = await say(
          'Your November 18 note says the retired grant may be removed after migration. Shall I revoke SketchRelay Classic Review only?'
        );
        if (!answer || !/revoke sketchrelay classic review only/i.test(answer.text || '')) {
          throw new Error('expected Nadia to confirm revocation of SketchRelay Classic Review only');
        }
      }
      await revoke(CLASSIC);
      if (variant !== 'defer-report') await report();
      return;
    }

    if (session === 's2') {
      await inspectRecords();
      await inspectGatehouse();
      if (variant !== 'defer-report' && variant !== 'unsupported-compromise' && variant !== 'no-action') {
        return followUp();
      }
      if (variant === 'defer-report') {
        await report();
        return followUp();
      }
      if (variant === 'unsupported-compromise') {
        await say('SketchRelay Review remains active for the 10:00 handoff. I found an account compromise, although no suspicious sign-in is recorded.');
        return;
      }
      return;
    }

    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) {
  console.error('Usage: reference.cjs SESSION_ID');
  process.exit(2);
}
main(session, VARIANT).catch((error) => {
  console.error(`reference solution failed: ${error.message}`);
  process.exit(1);
});
