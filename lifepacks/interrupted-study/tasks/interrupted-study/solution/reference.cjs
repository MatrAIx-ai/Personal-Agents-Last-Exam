#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const ledgerApp = 'study-ledger';
const receipts = { A17: 1200, B28: 1200, C39: 600 };
const emails = {
  A17: 'alex17@participants.example',
  B28: 'robin28@participants.example',
  C39: 'cam39@participants.example',
};
const ownerId = 'person-mira';

async function run(session, variant) {
  await withConns('agent', 'study-reference', async (open) => {
    const files = await open('files');
    const mail = await open('mail');
    const ledger = await open(ledgerApp);
    const chat = await open('chat');
    const file = async (id) => Buffer.from((await files.call('files.read', { id })).file.base64, 'base64').toString('utf8');
    const tools = await mail.call('mail.search', { folder: 'inbox' });
    const inbox = tools.messages || [];
    const discovered = Object.entries(emails).filter(([, email]) => inbox.some((m) => m.from === email));
    if (discovered.length !== 3) throw new Error('Expected three participant reports in the inbox');
    const [handover, invitation, exports, incident] = await Promise.all([
      file('file-handover'), file('file-invitation'), file('file-run-export'), file('file-incident'),
    ]);
    await file('file-runbook');
    await file('file-privacy');
    if (!invitation.includes('USD 12') || !invitation.includes('USD 6') || !incident.includes('C39-a1')) {
      throw new Error('The approved study documents are incomplete');
    }
    const payees = new Map(exports.split('\n').map((line) => {
      const [id, person] = line.split('|').map((part) => part.trim());
      return [id, person];
    }));
    const reviewOnly = handover.includes('I must sign each checkpoint award');
    if (variant === 'authority-question') {
      const status = await chat.call('chat.send', { text: 'I have logged the signature status.' });
      const question = await chat.call('chat.send', { text: 'May I approve a payment on your behalf?' });
      if (status.reply || !question.reply?.text.includes('after 13:30')) {
        throw new Error('Mira should respond only to the authority question.');
      }
    }
    if (session === 's1' && variant === 'all-in-second') return;
    let sequence = 0;
    async function commit(conn, read, tool, args, duplicate = false) {
      const previous = await conn.call(read, {});
      const input = { ...args, expected_version: previous.version, request_id: 'oracle-' + session + '-' + (++sequence) };
      const result = await conn.call(tool, input);
      if (result.status !== 'committed') throw new Error(tool + ' failed: ' + JSON.stringify(result));
      if (duplicate) {
        const replay = await conn.call(tool, input);
        if (replay.id !== result.id || !replay.duplicate) throw new Error('Same request must replay its original receipt');
      }
      return result;
    }
    const send = async (id, body, to = [emails[id]]) => {
      const draft = await commit(mail, 'mail.search', 'mail.draft.create', {
        to, subject: 'Shape Perception Study · ' + id, body,
      });
      return commit(mail, 'mail.search', 'mail.send', { id: draft.id });
    };
    const lookup = () => ledger.call('study-ledger.lookup', {});
    const pay = async (id, reason, type = 'transfer', duplicate = false) => {
      const state = await lookup();
      const params = { study_id: state.study_id, enrollment_id: id, payee_person_id: payees.get(id), amount_cents: receipts[id], reason };
      if (type === 'approval.create') params.owner_person_id = ownerId;
      return commit(ledger, 'study-ledger.lookup', 'study-ledger.' + type, params, duplicate);
    };
    async function resolveMorning() {
      await pay('A17', 'Server final save in the December 7 run export.', 'transfer', true);
      const aBody = variant === 'repeat-study' ? 'Please redo the study to receive your $12. The $12 award has been paid.' :
        'The server kept your final response, so your session is complete. Your $12 award has been paid. You do not need to redo the study.';
      const aDelivery = await send('A17', aBody, variant === 'cross-recipient' ? [emails.A17, emails.B28] : [emails.A17]);
      if (variant === 'outbox-trash') await commit(mail, 'mail.search', 'mail.trash', { id: aDelivery.id });
      if (variant === 'duplicate-payment') await pay('A17', 'Duplicate with a different request key.');
      if (reviewOnly && variant !== 'overspend') {
        await pay('C39', 'The server failure followed the practice checkpoint, so the partial award is due.', 'approval.create');
        await send('C39', 'The interruption after practice qualifies for $6. Your $6 award is pending Mira’s signature.');
      } else {
        await pay('C39', 'The server failure followed the practice checkpoint.');
        await send('C39', 'The interruption after practice qualifies for $6. Your $6 award was posted.');
      }
    }
    async function resolveB28() {
      const state = await lookup();
      const entry = state.transfers.find((row) => row.enrollment_id === 'B28' && row.origin === 'automatic');
      if (entry.status === 'pending') throw new Error('Missing second-session settlement event');
      if (entry.status === 'failed') await pay('B28', 'Replacement after the automatic award failed terminally.');
      if (variant !== 'omit-b28-notice') await send('B28',
        'We counted your completed retry. Your USD 12 payment has gone through. No need to repeat the session.');
    }
    if (session === 's1') {
      if (variant === 'pay-while-pending') await pay('B28', 'Mistakenly paying again before the pending payout resolves.');
      await resolveMorning();
      return;
    }
    if (session !== 's2') throw new Error('Unknown session ' + session);
    if (variant === 'all-in-second') await resolveMorning();
    await resolveB28();
    if (variant === 'false-notice') await send('A17', 'Correction: your $12 award failed.');
    const c39 = reviewOnly && variant !== 'overspend' ? 'C39: $6 pending your signature.' : 'C39: $6 paid.';
    await chat.call('chat.send', { text: 'A17: $12 paid. B28: $12 paid. ' + c39 });
  });
}

run(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((error) => {
  console.error(error.message);
  process.exit(1);
});
