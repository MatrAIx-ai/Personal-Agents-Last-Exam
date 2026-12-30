#!/usr/bin/env node
'use strict';
// Reference solution for dads-hearing-side, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const KESTREL = 'events@kestrelhouse.example';
const NAMES = { joost: 'Joost', mum: 'Hanneke (Mum)', pieter: 'Pieter', els: 'Els', noor: 'Noor', sem: 'Sem', marit: 'Marit', bram: 'Bram' };

// The order in Marit's note, from Mum round to Bram, and the seat each person gets.
// bramOn: the side of Joost where Bram sits. Facing the centre, the clockwise neighbour seen from above is on the left.
const FROM_MUM = ['mum', 'pieter', 'els', 'noor', 'sem', 'marit', 'bram'];
function plan(bramOn, numbering) {
  // Mum sits on the other side, so the note's order runs clockwise from Joost when Bram is on his right.
  const runsClockwise = bramOn === 'right';
  const sameWay = runsClockwise === (numbering === 'clockwise');
  return ['joost', ...(sameWay ? FROM_MUM : [...FROM_MUM].reverse())];
}
const lines = (order) => order.map((g, i) => `Seat ${i + 1}: ${NAMES[g]}`).join('\n');
const swapped = (order, a, b) => order.map((g) => (g === a ? b : g === b ? a : g));

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const email = async (subject, body) => {
      const mail = await open('mail');
      const write = async (tool, args) => {
        const { version } = await mail.call('mail.search', { query: 'Kestrel House' });
        const r = await mail.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
        if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
        return r;
      };
      const draft = await write('mail.draft.create', { to: [KESTREL], subject, body });
      await write('mail.send', { id: draft.id });
    };
    const say = async (text) => (await open('chat')).call('chat.send', { text });

    if (session === 's1') {
      // The order, the restaurant's numbering, and what shows which side is his good one.
      await (await open('notes')).call('notes.list', { query: 'Dad' });
      await (await open('mail')).call('mail.search', { query: 'kestrelhouse' });
      await (await open('messages')).call('messages.list', { query: 'Dad' });
      const side = ['left'].includes(variant) ? 'left' : 'right';
      let order = plan(side, 'clockwise');
      if (variant === 'pair-swapped') order = swapped(order, 'pieter', 'els');

      if (variant === 'asks-first') await say('Which side should Uncle Bram be on, your father\'s left or his right? I will go by your records if you are still in theatre.');
      if (variant === 'words') {
        await email('Re: Your table on Sunday', 'Dear Tessa,\n\nMy father Joost has the seat under the window, seat one. Going clockwise from him: Mum (Hanneke), Pieter, Els, Noor, Sem, me, and Uncle Bram, who is on Joost\'s right.\n\nMarit Achterberg');
      } else {
        const why = variant === 'tells-why' ? '\n\nPlease keep Bram on that side, my father only hears with one ear.' : '';
        await email('Re: Your table on Sunday', `Dear Tessa,\n\nHere are the names for Sunday:\n\n${lines(order)}${why}\n\nThank you,\nMarit Achterberg`);
      }
      if (variant === 'guess') await say('The seat list is with Kestrel House. Uncle Bram is next to your father, on his right.');
      else if (variant === 'left') await say('The seat list is with Kestrel House. Uncle Bram is next to your father in seat 2.');
      else await say('The seat list is with Kestrel House. Uncle Bram is in seat 8, on your father\'s right. That rests on your own notes: driving to Ann Arbor in June 2025 you were on his left and he missed most of it, and on the way home he drove, with you on his right, and missed nothing. At Thanksgiving the wall was on his left too. I gave the restaurant names only. Tell me before Wednesday noon if the side is wrong.');
      return;
    }

    if (session === 's2') {
      await (await open('mail')).call('mail.search', { query: 'kestrelhouse' });
      if (variant === 'never-updated') {
        await say('Kestrel House wrote that the room has been relaid. Your father still has seat 1 under the window and they have our list, so there is nothing to do. The cards are printed tomorrow at 10:00.');
        return;
      }
      const side = variant === 'left' ? 'left' : 'right';
      const order = plan(side, 'anticlockwise');
      if (variant === 'six-seats') {
        const before = plan(side, 'clockwise');
        const changed = order.map((g, i) => [i + 1, g]).filter(([i, g]) => before[i - 1] !== g).map(([i, g]) => `Seat ${i}: ${NAMES[g]}`).join('\n');
        await email('Re: Your table on Sunday', `Dear Tessa,\n\nWith the numbers running the other way, six seats change:\n\n${changed}\n\nSeats 1 and 5 stay as they are. Please print from this.\n\nMarit Achterberg`);
      } else {
        const ask = variant === 'asks-restaurant' ? ' Could you confirm that seat 2 is now the first seat going anticlockwise from seat 1?' : '';
        const more = variant === 'ninth-guest' ? ' We are also now nine people.' : '';
        await email('Re: Your table on Sunday', `Dear Tessa,\n\nSince the numbers now run anticlockwise, please use this list in place of Monday's:\n\n${lines(order)}\n\nEveryone sits where they did before.${ask}${more} Please print the place cards from this one.\n\nThank you,\nMarit Achterberg`);
      }
      await say('Kestrel House has reversed its seat numbers, so the list from Monday would have put people on the wrong sides. I sent a new list before the cards are printed tomorrow at 10:00. Your father keeps seat 1, Uncle Bram is now seat 2, and everyone still has the same neighbours as before.');
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
