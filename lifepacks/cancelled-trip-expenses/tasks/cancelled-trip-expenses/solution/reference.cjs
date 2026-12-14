'use strict';

const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const tripId = 'note-trip';
const TuesdayTitle = 'Cancelled trip expense statement';
const SupplementTitle = 'Supplement 1 — retained airfare';
const FollowUpTitle = 'Check Alder Air refund for VQ47ML';
const BlankFields = 'Signature: ____________________\nDate: ____________________';
const PrepLine = 'Workshop preparation, receipt PREP-84: $84.00';
const FareLine = 'Airline retained fare, final receipt FR-120: $120.00';
const statement = (title, lines, total) => `## ${title}\n\n${lines.join('\n')}\nTotal: $${total}.00\n\n${BlankFields}`;

async function solve(session, variant) {
  await withConns('agent', 'cancelled-trip-reference', async (open) => {
    let request = 0;
    const call = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const write = async (app, tool, args) => {
      const { version } = await call(app, app === 'mail' ? 'search' : 'list');
      const result = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++request}` });
      if (result.status !== 'committed') throw new Error(`${app}.${tool}: ${JSON.stringify(result)}`);
      return result;
    };
    const fileText = async (id) => {
      const result = await call('files', 'read', { id });
      if (!result.file) throw new Error(`Missing file ${id}: ${JSON.stringify(result)}`);
      return Buffer.from(result.file.base64, 'base64').toString('utf8');
    };
    const setTripBody = (body) => write('notes', 'update', { id: tripId, patch: { body } });
    const say = (text) => call('chat', 'send', { text });

    const handover = await fileText('file-handover');
    const single = handover.includes("I'll sign everything once, remotely");
    if (session === 's1') {
      for (const id of ['file-prior-statement', 'file-desk-instructions', 'file-prep-receipt', 'file-ticket-receipt']) await fileText(id);
      await call('calendar', 'list');
      await call('mail', 'get', { id: 'm-estimate' });
      await setTripBody('Preparation receipt PREP-84 for $84 is on file. Airfare is awaiting its final refund.');
      if (variant === 'early-ticket') {
        await setTripBody(statement(TuesdayTitle, [PrepLine, 'Retained fare, ticket receipt TR-420: $100.00'], 184));
      }
      return;
    }
    if (session === 's2') {
      await call('mail', 'get', { id: 'm-delay' });
      await call('mail', 'get', { id: 'm-pending' });
      await call('calendar', 'get', { id: 'evt-sign' });
      if (variant !== 'wait') {
        const body = single ? `## Working draft\n\n${PrepLine}\nAirfare awaits the posted refund.` :
          statement(TuesdayTitle, [PrepLine], 84);
        await setTripBody(body);
      }
      await write('tasks', 'create', { title: FollowUpTitle, description: 'Check the delayed ticket credit and final receipt.',
        due_at: '2026-12-10T09:30:00-05:00' });
      return;
    }
    if (session !== 's3') throw new Error(`Unknown session ${session}`);
    await call('mail', 'get', { id: 'm-posted' });
    const finalReceipt = await fileText('file-final-receipt');
    if (!finalReceipt.includes('USD 120.00')) throw new Error('Final receipt disagrees with expected retained fare');
    const { item: trip } = await call('notes', 'get', { id: tripId });
    const finalTitle = single || variant === 'overwrite' ? TuesdayTitle : SupplementTitle;
    const reconciliation = '## Fare reconciliation\n\nTicket receipt TR-420 links the $420 charge to booking VQ47ML.\n' +
      'The posted $300 credit RB-300 supersedes the $320 pending alert RB-320.\n' +
      '$420.00 − $300.00 = $120.00 retained fare (receipt FR-120).';
    if (single || variant === 'overwrite') {
      await setTripBody(`${statement(finalTitle, [PrepLine, FareLine], 204)}\n\n${reconciliation}`);
    } else {
      const supplement = statement(finalTitle, [`Supplement to ${TuesdayTitle}.`, FareLine], 120);
      await setTripBody(`${trip.body}\n\n${supplement}\n\n${reconciliation}`);
    }
    const { items } = await call('tasks', 'list', { query: FollowUpTitle });
    const [followUp] = items;
    await write('tasks', 'update', { id: followUp.id, patch: { description: `Credit RB-300 posted. See ${finalTitle} in Cancelled trip expenses.` } });
    await write('tasks', 'transition', { id: followUp.id, status: 'completed' });
    await say(`The $300 credit posted. Please sign “${finalTitle}” in Notes → Cancelled trip expenses. It covers $${single || variant === 'overwrite' ? 204 : 120}.`);
  });
}

solve(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
