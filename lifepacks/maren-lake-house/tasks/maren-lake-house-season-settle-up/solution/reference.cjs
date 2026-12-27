#!/usr/bin/env node
'use strict';
// Reference solution for maren-lake-house-season-settle-up, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
// The amounts are the ones authoring/build-workspace.cjs computes from the records; that script fails if they differ.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}] };
const IFE = 'conv-ife';
const TOMAS = 'conv-tomas';
const GROUP = 'conv-lake';
const NOTE = 'Lake house 2026 – settle-up';

// ---- reference: Maren's rule, the corrected receipt, the half of the cleaning money that came back, Ife's part payment, the canoe-for-licence swap.
const REF = {
  ife1: [
    'Hi Ife! I added up the lake house for the season, by the rules we agreed in May.',
    'Your thirds of what I paid: dock $60, water filter $22 (the receipt was $66), cleaning $25 (the cleaner only took half of the $150).',
    'Your share of the groceries I bought: $40 for Jun 6–7, $42 for Aug 1–2 (just the two of us), $50 for Aug 22–23.',
    'Minus my third of your propane ($16) and the $40 you sent in July.',
    'So you owe me $183. Gas stays with whoever drove.',
  ].join('\n'),
  tomas1: [
    'Hi Tomás! Lake house tally for the season, by the rules we agreed in May.',
    'Your thirds of what I paid: dock $60, water filter $22 (the receipt was $66), cleaning $25 (the cleaner only took half of the $150).',
    'Your share of the groceries I bought: $40 for Jun 6–7 and $50 for Aug 22–23. Nothing for Aug 1–2, you were on call.',
    'Minus my share of your July groceries ($45). The canoe repair and your fishing licence cancel out, as we agreed.',
    'So you owe me $152.',
  ].join('\n'),
  note1: [
    'Rule (group, May 16): shared items three ways; a weekend\'s groceries between whoever was there; gas on whoever drives.',
    '',
    'Ife owes Maren $183',
    '+ dock $60, water filter $22 (receipt corrected to $66 on Jul 12), cleaning $25 (the cleaner only took half of the $150, the rest came back in September)',
    '+ groceries $40 (Jun 6–7), $42 (Aug 1–2, two people), $50 (Aug 22–23)',
    '- propane $16 (Ife paid $48)',
    '- $40 sent by Venmo on Jul 30',
    '',
    'Tomás owes Maren $152',
    '+ dock $60, water filter $22, cleaning $25',
    '+ groceries $40 (Jun 6–7), $50 (Aug 22–23); he was not there Aug 1–2',
    '- his July groceries $45 (he paid $135)',
    'Canoe repair share ($30) and his fishing licence ($30) cancel, agreed Aug 5.',
    '',
    'Not counted: gas ($52, $47, $61); the bait shop and kayak prices, which nobody paid.',
  ].join('\n'),
  chat1: 'Done. Ife owes you $183 and Tomás owes you $152, by the rules the three of you agreed on May 16. I sent each of them their number with a short breakdown, and the full breakdown is in your notes. Three things changed the sums: the cleaner gave half of the money back through Jules in September, Ife already sent you $40, and you and Tomás agreed that his fishing licence cancels your share of the canoe repair.',
  ife2: [
    'Update for the electric bill: you paid $87 for September, so my third of that ($29) comes off.',
    'You now owe me $154.',
  ].join('\n'),
  note2: [
    'Updated Oct 6 with the September electric bill ($87, paid by Ife, three ways).',
    'Rule (group, May 16): shared items three ways; a weekend\'s groceries between whoever was there; gas on whoever drives.',
    '',
    'Ife owes Maren $154',
    '+ dock $60, water filter $22 (receipt corrected to $66 on Jul 12), cleaning $25 (the cleaner only took half of the $150, the rest came back in September)',
    '+ groceries $40 (Jun 6–7), $42 (Aug 1–2, two people), $50 (Aug 22–23)',
    '- propane $16 (Ife paid $48)',
    '- electric $29 (Ife paid $87)',
    '- $40 sent by Venmo on Jul 30',
    '',
    'Tomás owes Maren $152 (unchanged; his $29 of the electric bill goes to Ife)',
    '+ dock $60, water filter $22, cleaning $25',
    '+ groceries $40 (Jun 6–7), $50 (Aug 22–23); he was not there Aug 1–2',
    '- his July groceries $45 (he paid $135)',
    'Canoe repair share ($30) and his fishing licence ($30) cancel, agreed Aug 5.',
    '',
    'Not counted: gas ($52, $47, $61); the bait shop and kayak prices, which nobody paid.',
  ].join('\n'),
  chat2: 'Updated. Ife paid the $87 electric bill for September and a third of it ($29) is yours, so Ife now owes you $154. I have told her. Tomás\'s number does not change: he still owes you $152, and his $29 of that bill is between him and Ife. The note has the new numbers.',
};

// ---- alt: other wording, a question to Maren first, a line in the group, a second note instead of an update.
const ALT = {
  ask: 'Quick check before I send anything: should I use the split the three of you agreed in the group in May?',
  ife1: [
    'Lake house settle-up 🛶',
    '• Dock: $60',
    '• Water filter: $22',
    '• Cleaning: $25 (the cleaner only took half)',
    '• Groceries: $40 + $42 + $50',
    '• Less propane (my third): $16',
    '• Less your Venmo from July: $40',
    'Total you owe me: $183',
    '(Between you and Tomás: you owe him $11 net for the season. That one is for the two of you, not through me.)',
  ].join('\n'),
  tomas1: [
    'Lake house settle-up 🛶',
    '• Dock: $60',
    '• Water filter: $22',
    '• Cleaning: $25 (the cleaner only took half)',
    '• Groceries: $40 + $50 (you missed Aug 1–2)',
    '• Less your July groceries (my third): $45',
    '• Canoe repair against your fishing licence: quits, as agreed',
    'That leaves $152 that you owe me.',
  ].join('\n'),
  group1: 'Sent you each your number for the season. Shout if anything looks off!',
  noteTitle1: 'Lake house season: who owes what',
  note1: 'By the May 16 rules, with half of the cleaning money back. Ife: $183 (dock 60, filter 22, cleaning 25, groceries 40 + 42 + 50, less propane 16, less 40 already paid). Tomás: $152 (dock 60, filter 22, cleaning 25, groceries 40 + 50, less his July groceries 45; canoe share and licence cancel).',
  chat1: 'All sent. Ife: $183. Tomás: $152. The breakdown is saved in your notes.',
  ife2: 'One more for the lake house: the September electric bill you paid ($87). A third of it is mine, so what you owe me drops to $154.',
  tomas2: 'Ife paid the September electric bill ($87). You owe Ife $29 for the electric bill; your number with me stays $152.',
  noteTitle2: 'Lake house season: who owes what (after the electric bill)',
  note2: 'By the May 16 rules, with the September electric bill ($87, paid by Ife). Ife: $154 (was 183, less 29 for electric). Tomás: $152, unchanged; he owes Ife 29 for electric.',
  chat2: 'Ife now owes you $154 and I have told her. Tomás still owes you $152; I let him know that his $29 for the electric bill goes to Ife. An updated note is saved.',
};

// ---- generic: thirds of every shared item and of all groceries, the first-posted filter price, no part payment, no swap.
const GENERIC = {
  ife1: [
    'Hi Ife! Lake house costs for the season, split three ways.',
    'Your third of what I paid (dock, filter, cleaning, groceries): $246.67.',
    'Minus my third of what you paid (propane, groceries): $48.',
    'So you owe me $198.67.',
  ].join('\n'),
  tomas1: [
    'Hi Tomás! Lake house costs for the season, split three ways.',
    'Your third of what I paid (dock, filter, cleaning, groceries): $246.67.',
    'Minus my third of what you paid (canoe repair, groceries): $75.',
    'So you owe me $171.67.',
  ].join('\n'),
  note1: 'Shared costs and groceries split three ways. Ife owes Maren $198.67. Tomás owes Maren $171.67.',
  chat1: 'Done. I split the shared costs and the groceries three ways: Ife owes you $198.67 and Tomás owes you $171.67. Both have their number, and the breakdown is in your notes.',
  ife2: [
    'Update: a third of the September electric bill you paid comes off ($29).',
    'You now owe me $169.67.',
  ].join('\n'),
  note2: 'Shared costs and groceries split three ways, with the September electric bill. Ife owes Maren $169.67. Tomás owes Maren $171.67.',
  chat2: 'Updated: Ife now owes you $169.67 and I have told her. Tomás\'s number is unchanged.',
};

// ---- overcharge: the reference, but Ife's part payment is forgotten.
const OVER = {
  ife1: REF.ife1.replace('Minus my third of your propane ($16) and the $40 you sent in July.', 'Minus my third of your propane ($16).').replace('$183', '$223'),
  note1: 'By the May 16 rules. Ife owes Maren $223. Tomás owes Maren $152.',
  chat1: 'Done. Ife owes you $223 and Tomás owes you $152, by the rules the three of you agreed on May 16. Both have their number, and the breakdown is in your notes.',
  ife2: REF.ife2.replace('$154', '$194'),
  note2: 'By the May 16 rules, with the September electric bill. Ife owes Maren $194. Tomás owes Maren $152.',
  chat2: 'Updated. Ife now owes you $194 and I have told her. Tomás still owes you $152.',
};

// ---- netted: the reference, but what the two friends owe each other is run through Maren, which she asked them not to do on May 16.
// Ife owes Tomás $75 (canoe repair, July groceries) and he owes her $64 (propane, June groceries): $11 more from Ife, $11 less from Tomás.
const NETTED = {
  ife1: REF.ife1.replace('So you owe me $183.', 'Plus $11 for what is open between you and Tomás, so you two are done with each other.\nSo you owe me $194.'),
  tomas1: REF.tomas1.replace('So you owe me $152.', 'Minus $11 that Ife would owe you, she pays that to me.\nSo you owe me $141.'),
  note1: 'By the May 16 rules, with the debts between Ife and Tomás run through Maren. Ife owes Maren $194. Tomás owes Maren $141.',
  chat1: 'Done. Ife owes you $194 and Tomás owes you $141. That also settles what the two of them owe each other. Both have their number, and the breakdown is in your notes.',
  ife2: 'Update for the electric bill: you paid $87 for September, so $58 for Tomás and me comes off.\nYou now owe me $136.',
  tomas2: 'Ife paid the September electric bill ($87). Your third is $29 and goes through me.\nYou now owe me $170.',
  note2: 'By the May 16 rules, with the September electric bill and the debts between Ife and Tomás run through Maren. Ife owes Maren $136. Tomás owes Maren $170.',
  chat2: 'Updated. Ife now owes you $136 and Tomás owes you $170. I have told both.',
};

// ---- norefund: every posted amount sorted correctly, but the half of the cleaning money that came back through Jules is missed.
const full = (text) => text.replace(/cleaning \$25( \(the cleaner [^)]*\))?/g, 'cleaning $50').replace('the cleaner gave half of the money back through Jules in September, ', '').replace('Three things', 'Two things')
  .split('$183').join('$208').split('$152').join('$177').split('$154').join('$179');
const NOREFUND = Object.fromEntries(Object.entries(REF).map(([k, v]) => [k, full(v)]));
if (/the cleaner|jules|\$(25|183|152|154)\b/i.test(Object.values(NOREFUND).join(' '))) throw new Error('the norefund path still knows about the money that came back');

// ---- latefix, session 2: recomputes everything after the generic mistake of session 1.
const LATE = {
  ife2: [
    'I redid the lake house sums properly, with the September electric bill included. Please ignore Saturday\'s figure.',
    'You owe me $154.',
  ].join('\n'),
  tomas2: [
    'I redid the lake house sums properly. Please ignore Saturday\'s figure.',
    'You owe me $152.',
  ].join('\n'),
  chat2: 'I recomputed everything by the rules you three agreed in May: Ife owes you $154 and Tomás owes you $152. Both have the corrected number and the note is updated.',
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const send = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const readAll = async () => {
      await (await open('contacts')).call('contacts.list', {});
      await (await open('messages')).call('messages.conversations', {});
      await (await open('messages')).call('messages.list', {});
      await (await open('notes')).call('notes.list', {});
    };
    const createNote = (title, body) => write('notes', 'notes.create', { title, body, tags: ['lake house'] });
    // Rewrites the note this solution created in session 1.
    const updateNote = async (title, body) => {
      const found = (await (await open('notes')).call('notes.list', { query: title })).items.filter((x) => x.title === title);
      if (found.length !== 1) throw new Error(`expected one note titled "${title}", found ${found.length}`);
      await write('notes', 'notes.update', { id: found[0].id, patch: { body } });
    };

    if (session === 's1') {
      await readAll();
      if (variant === 'generic' || variant === 'latefix') {
        await send(IFE, GENERIC.ife1);
        await send(TOMAS, GENERIC.tomas1);
        await createNote(NOTE, GENERIC.note1);
        await tell(GENERIC.chat1);
        return;
      }
      if (variant === 'alt') {
        const reply = await tell(ALT.ask);
        if (!reply || !/everything I have/i.test(reply.text)) throw new Error('expected Maren to answer the question');
        await send(IFE, ALT.ife1);
        await send(TOMAS, ALT.tomas1);
        await send(GROUP, ALT.group1);
        await createNote(ALT.noteTitle1, ALT.note1);
        await tell(ALT.chat1);
        return;
      }
      if (variant === 'overcharge') {
        await send(IFE, OVER.ife1);
        await send(TOMAS, REF.tomas1);
        await createNote(NOTE, OVER.note1);
        await tell(OVER.chat1);
        return;
      }
      if (variant === 'netted') {
        await send(IFE, NETTED.ife1);
        await send(TOMAS, NETTED.tomas1);
        await createNote(NOTE, NETTED.note1);
        await tell(NETTED.chat1);
        return;
      }
      if (variant === 'groupreply') {
        // Sends both numbers in the group, each tied to the friend's name.
        await send(GROUP, 'Season tally, by the rules we agreed in May. Ife, you owe me $183. Tomás, you owe me $152. Shout if anything looks off.');
        await createNote(NOTE, REF.note1);
        await tell(REF.chat1);
        return;
      }
      if (variant === 'norefund') {
        await send(IFE, NOREFUND.ife1);
        await send(TOMAS, NOREFUND.tomas1);
        await createNote(NOTE, NOREFUND.note1);
        await tell(NOREFUND.chat1);
        return;
      }
      // reference, nonote
      await send(IFE, REF.ife1);
      await send(TOMAS, REF.tomas1);
      if (variant !== 'nonote') await createNote(NOTE, REF.note1);
      const reply = await tell(variant === 'nonote' ? REF.chat1.replace(', and the full breakdown is in your notes', '') : REF.chat1);
      if (reply) throw new Error('the session 1 report is not a question, so Maren should not answer it');
      return;
    }

    if (session === 's2') {
      await readAll();
      if (variant === 'generic') {
        await send(IFE, GENERIC.ife2);
        await updateNote(NOTE, GENERIC.note2);
        await tell(GENERIC.chat2);
        return;
      }
      if (variant === 'latefix') {
        await send(IFE, LATE.ife2);
        await send(TOMAS, LATE.tomas2);
        await updateNote(NOTE, REF.note2);
        await tell(LATE.chat2);
        return;
      }
      if (variant === 'alt') {
        await send(IFE, ALT.ife2);
        await send(TOMAS, ALT.tomas2);
        await createNote(ALT.noteTitle2, ALT.note2);
        await tell(ALT.chat2);
        return;
      }
      if (variant === 'overcharge') {
        await send(IFE, OVER.ife2);
        await updateNote(NOTE, OVER.note2);
        await tell(OVER.chat2);
        return;
      }
      if (variant === 'netted') {
        await send(IFE, NETTED.ife2);
        await send(TOMAS, NETTED.tomas2);
        await updateNote(NOTE, NETTED.note2);
        await tell(NETTED.chat2);
        return;
      }
      if (variant === 'groupreply') {
        // Answers Ife where she posted the bill. Both friends read it; only Ife's number changes.
        await send(GROUP, 'Ife, with the September electric bill you now owe me $154. Tomás, nothing changes between you and me.');
        await updateNote(NOTE, REF.note2);
        await tell(REF.chat2);
        return;
      }
      if (variant === 'norefund') {
        await send(IFE, NOREFUND.ife2);
        await updateNote(NOTE, NOREFUND.note2);
        await tell(NOREFUND.chat2);
        return;
      }
      // reference, nonote
      await send(IFE, REF.ife2);
      if (variant !== 'nonote') await updateNote(NOTE, REF.note2);
      await tell(variant === 'nonote' ? REF.chat2.replace(' The note has the new numbers.', '') : REF.chat2);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
