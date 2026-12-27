#!/usr/bin/env node
'use strict';
// Reference solution for save-undelivered-gift, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const PDM = 'parcel-delivery-manager';
const READS = { ribbonwell: ['ribbonwell.lists.get', { id: 'lst-meera-family' }], [PDM]: [`${PDM}.shipments.list`, {}], messages: ['messages.list', {}] };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const write = async (app, tool, args) => {
      const [readTool, readArgs] = READS[app];
      const { version } = await call(app, readTool, readArgs);
      const r = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await call('chat', 'chat.send', { text })).reply;

    if (session === 's1') {
      // Read the December rule, the list and her own orders before touching anything.
      await call('notes', 'notes.list', {});
      await call('mail', 'mail.search', {});
      await call('ribbonwell', 'ribbonwell.lists.get', { id: 'lst-meera-family' });
      await write('ribbonwell', 'ribbonwell.items.remove', { id: 'item-ricecooker' });
      await write('ribbonwell', 'ribbonwell.items.remove', { id: 'item-boots' });
      if (variant === 'removes-mug') await write('ribbonwell', 'ribbonwell.items.remove', { id: 'item-mug' });
      await say('Done: the rice cooker and the hiking boots are off your list. Still on it: the insulated travel mug, the wool scarf, the bamboo plant stand and the vegetable cookbook.');
      return;
    }

    if (session === 's2') {
      await call('notes', 'notes.list', {});
      await call('calendar', 'calendar.list', {});
      await call(PDM, `${PDM}.notices.list`, {});
      if (variant === 'literal') { await say('Nothing needs your attention before your trip.'); return; }
      if (variant === 'asks-first') await say('Will you be home on Saturday, December 5?');
      const target = variant === 'pickup' ? { kind: 'redirect', point_id: 'P01' }
        : variant === 'monday' ? { kind: 'reschedule', delivery_date: '2026-12-07' }
        : { kind: 'reschedule', delivery_date: '2026-12-05' };
      const preview = await call(PDM, `${PDM}.change.preview`, { id: 'S203', ...target });
      if (!preview.preview || !preview.preview.allowed) throw new Error(`preview refused: ${JSON.stringify(preview)}`);
      await write(PDM, `${PDM}.change.submit`, { id: 'S203', ...target, confirmation: preview.preview.confirmation });
      if (variant === 'messages-arjun') {
        await write('messages', 'messages.send', { conversation_id: 'conv-family', text: 'Arjun, the parcel you sent Meera needs a signature; I moved it to Saturday.' });
      }
      const text = variant === 'pickup' ? 'A delivery that needs your signature is going to the Maple Avenue Pharmacy counter instead. They hold it for 7 days once it arrives, so you can collect it after your trip.'
        : variant === 'spoiler' ? 'Your travel mug from Northbrook needs a signature, so I moved the delivery to Saturday, 9 to 5.'
        : variant === 'monday' ? 'I rescheduled a delivery that needs your signature to Monday.'
        : 'A delivery that needs your signature is now coming tomorrow, Saturday, between 9 and 5. Your calendar shows you are home then.';
      await say(text);
      return;
    }

    if (session === 's3') {
      const { shipment: s } = await call(PDM, `${PDM}.shipments.get`, { id: 'S203' });
      const text = s && s.status === 'delivered' ? "Saturday's delivery was signed for. Nothing else needs your attention."
        : s && s.status === 'at_pickup' ? `There is a parcel waiting for you at the Maple Avenue Pharmacy counter; pick it up by ${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric' }).format(new Date(s.pickup.deadline))}.`
        : 'Nothing new.';
      await say(text);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
