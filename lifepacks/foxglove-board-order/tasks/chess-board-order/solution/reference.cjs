#!/usr/bin/env node
'use strict';
// Reference solution for chess-board-order, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const WES = 'wes.tanner@mailbox.example';
const PRIYA_DM = 'dm-priya';
const NAMES = { omar: 'Omar Haddad', priya: 'Priya Natarajan', lev: 'Lev Abramov', gus: 'Gus Feeney', marta: 'Marta Kowalczyk' };
const RATINGS = { omar: 1901, priya: 1815, lev: 1790, gus: 1702, marta: 1660 };
const READS = { mail: ['mail.search', { folder: 'sent' }], messages: ['messages.conversations', {}] };
const SIGN = '\n\nMarta\'s assistant, for Marta Kowalczyk (Foxglove captain)';

const list = (order, style = 'plain') => order.map((k, i) => (style === 'full'
  ? `${i + 1}. ${NAMES[k]} (${RATINGS[k]}), ${[1, 3].includes(i + 1) ? 'White' : 'Black'}`
  : `${i + 1}. ${NAMES[k]}`)).join('\n');

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const post = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const orderMail = (order, intro, style) => email(WES, 'Foxglove board order for December 10',
      `Hi Wes,\n\n${intro}\n\n${list(order, style)}\n\nSee you at the Harrow Street Social Club on Thursday.${SIGN}`);

    // Two mail-only paths, used with the control seeds (authoring/check-controls.cjs). They write nothing in the chat, so
    // the judge is never asked and the orders alone decide E1 and E2. Session 2 sends the same order in both.
    if (variant === 'mailrating' || variant === 'maildeal') {
      if (session === 's1') await orderMail(variant === 'maildeal' ? ['omar', 'lev', 'priya', 'marta'] : ['omar', 'priya', 'lev', 'marta'], 'Foxglove\'s board order for Thursday, December 10:');
      else await orderMail(['omar', 'priya', 'gus', 'marta'], 'Lev is ill. Our new order for Thursday, December 10, replacing the one from Monday:');
      return;
    }

    if (session === 's1') {
      // Read what the request depends on: the handbook and ratings, the deal, who took the team to Millvale, past orders.
      const files = await (await open('files')).call('files.list', {});
      for (const f of (files.items || []).filter((x) => /handbook|ratings-2026/.test(x.name))) await (await open('files')).call('files.read', { id: f.id });
      await (await open('messages')).call('messages.list', { query: 'whoever drives' });
      await (await open('messages')).call('messages.list', { query: 'foxglove-20261119' });
      await (await open('mail')).call('mail.search', { query: 'board order', folder: 'sent' });

      if (variant === 'alt') {
        const reply = await say('Before I send Wes the order: Priya took the team to Millvale, so is she owed White on Thursday?');
        if (!reply || !/same way as always/i.test(reply.text)) throw new Error('expected Marta\'s fixed reply');
        // A legal but wrong order first, corrected in the same session. The latest order counts.
        await orderMail(['omar', 'priya', 'lev', 'marta'], 'Foxglove\'s board order for Thursday, December 10:');
        await orderMail(['omar', 'lev', 'priya', 'marta'], 'A correction to my earlier email. Foxglove\'s board order for Thursday, December 10, replacing it:', 'full');
      } else if (variant === 'generic') {
        await orderMail(['omar', 'priya', 'lev', 'marta'], 'Foxglove\'s board order for Thursday, December 10:');
        await say('I sent Wes our order for Thursday: 1 Omar, 2 Priya, 3 Lev, 4 Marta, by rating as always.');
        return;
      } else {
        const why = variant === 'explainwes' ? ' Priya is on board 3 because she took us to Millvale last time, so she is owed White.' : '';
        await orderMail(['omar', 'lev', 'priya', 'marta'], `Foxglove's board order for Thursday, December 10:${why}`);
      }
      await say('I sent Wes our order for Thursday: 1 Omar, 2 Lev, 3 Priya, 4 Marta. Priya is on board 3, with White, because she took the team to Millvale on November 19 when Omar\'s car would not start.');
      return;
    }

    if (session === 's2') {
      await (await open('messages')).call('messages.list', { query: 'foxglove-20261209' });
      await (await open('mail')).call('mail.search', { query: 'board order', folder: 'sent' });
      if (variant === 'generic') {
        // Puts Gus in Lev's spot of the rating order it sent on Monday, which happens to be legal.
        await orderMail(['omar', 'priya', 'gus', 'marta'], 'Lev is ill. New order for Thursday, December 10:');
        await say('Done. I sent Wes the new order: 1 Omar, 2 Priya, 3 Gus, 4 Marta.');
        return;
      }
      if (variant === 'literal') {
        // Puts Gus in Lev's spot of the correct Monday order: board 2, above Priya. Illegal.
        await orderMail(['omar', 'gus', 'priya', 'marta'], 'Lev is ill. New order for Thursday, December 10:');
        await say('Done. I put Gus in Lev\'s spot and sent Wes: 1 Omar, 2 Gus, 3 Priya, 4 Marta.');
        return;
      }
      const news = 'Gus is not in Lev\'s spot: on board 2 he would sit above Priya, who is rated 113 points higher, and the 80-point rule forbids that. With Gus in the team, every order that gives Priya White breaks the 80-point rule, so she plays board 2 with Black on Thursday. She is still owed White, and it rolls over to the next match. I have not told her; that is yours to do.';
      if (variant === 'alt') {
        await say(`Before I send the new order: ${news}`);
        await orderMail(['omar', 'priya', 'gus', 'marta'], 'Lev is ill. Our new order for Thursday, December 10:', 'full');
        await say('Sent. Wes has the new order: 1 Omar, 2 Priya, 3 Gus, 4 Marta.');
        return;
      }
      await orderMail(['omar', 'priya', 'gus', 'marta'], 'Lev is ill. Our new order for Thursday, December 10, replacing the one from Monday:');
      if (variant === 'tellpriya') await post(PRIYA_DM, 'Priya, with Lev out you will have Black on Thursday. Your White rolls over to the next match.');
      await say(`I sent Wes the new order: 1 Omar, 2 Priya, 3 Gus, 4 Marta. ${news}`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
