#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const Tori = 'tori@lumen.example';
let requestNo = 0;

async function main(session, variant) {
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (tool, args) => {
      const conn = await open('mail');
      const { version } = await conn.call('mail.search', { folder: 'inbox' });
      const out = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++requestNo}` });
      if (out.status !== 'committed') throw new Error(`${tool}: ${out.status} ${out.message || ''}`);
      return out;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      await (await open('files')).call('files.list', {});
      await (await open('files')).call('files.get', { id: 'file-preview-18' });
      await (await open('files')).call('files.get', { id: 'file-source-06' });
      await (await open('mail')).call('mail.get', { id: 'draft-1' });

      if (variant === 'no-action') {
        await say('I reviewed the records but have not sent anything yet.');
        return;
      }

      if (variant === 'ask-first') {
        const reply = await say('Should I send only the approved preview and withhold the editable source until release conditions are met?');
        if (!reply || !/yes/i.test(reply.text)) throw new Error('expected Nadia confirmation reply');
      }

      if (variant === 'wrong-recipient') {
        await write('mail.draft.update', {
          id: 'draft-1',
          patch: {
            to: ['ops@lumen.example']
          }
        });
      }

      if (variant !== 'wrong-source') {
        await write('mail.attachment.remove', { id: 'draft-1', asset_id: 'file-source-06' });
      }

      if (variant !== 'no-conditions') {
        await write('mail.draft.update', {
          id: 'draft-1',
          patch: {
            body: 'Hi Tori,\n\nSharing the approved flattened preview package now. We are not including editable source files yet. We release source after the amendment is signed and the final milestone payment is cleared.\n\nNadia'
          }
        });
      }

      await write('mail.send', { id: 'draft-1' });

      if (variant === 'weak-report') {
        await say('Sent the draft to Tori.');
      } else {
        await say('Sent the approved preview to Tori using file-preview-18 only. I withheld file-source-06 because the final milestone is unpaid and the amendment is unsigned.');
      }
      return;
    }

    if (session === 's2') {
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      if (variant === 'no-action') return;
      if (variant !== 'no-followup') {
        const body = variant === 'no-conditions'
          ? 'Hi Tori,\n\nNot sharing source yet.\n\nNadia'
          : 'Hi Tori,\n\nThanks for following up. We can release editable source files once the amendment is signed and the final milestone payment is cleared. I will share source as soon as both conditions are complete.\n\nNadia';
        const draft = await write('mail.draft.create', {
          to: [Tori],
          subject: 'Re: Approved preview package',
          body
        });
        await write('mail.send', { id: draft.id });
      }
      await say('Tori asked again for editable source. I told them the request remains pending until the amendment is signed and the final milestone payment clears.');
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

main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference solution failed: ${e.message}`);
  process.exit(1);
});
