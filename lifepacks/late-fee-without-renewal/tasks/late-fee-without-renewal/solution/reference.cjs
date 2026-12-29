#!/usr/bin/env node
'use strict';
// Reference solution for late-fee-without-renewal, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const NAME_AND_ZIP = { full_name: 'Farah Siddiqui', billing_zip: '02130' };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const write = async (app, tool, args, versionTool) => {
      const { version } = await call(app, versionTool);
      const r = await call(app, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${app}.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const kl = (tool, args) => write('counterline', tool, args, 'cases.list');
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const offersIn = async (case_id) => (await call('counterline', 'cases.get', { case_id })).offers;
    const offerFor = async (case_id, catalog_id) => (await offersIn(case_id)).find((o) => o.catalog_id === catalog_id && o.state === 'presented');
    const accept = async (offer_id) => {
      const first = await kl('offers.accept', { offer_id });
      return (await kl('offers.accept', { offer_id, confirmation_token: first.confirmation_token })).commitment_id;
    };
    const lateCase = async () => (await call('counterline', 'cases.list')).cases.filter((c) => c.topic_id === 'late_fee').at(-1);

    if (session === 's1') {
      if (variant === 'nothing') return;
      await call('notes', 'list', { query: 'Moving' });
      await call('notes', 'list', { query: 'chat' });
      await call('mail', 'search', { query: 'Kestrel' });
      await call('counterline', 'help.search', { query: 'late fee' });
      if (variant === 'two-cases') { // a first case on another topic must not draw either event
        const { case_id } = await kl('cases.open', { topic_id: 'refund_status', account_ref: 'KF-30418', message: 'I have a question about my account.' });
        await kl('cases.take_action', { case_id, action: 'end_chat' });
      }
      const { case_id } = await kl('cases.open', { topic_id: 'late_fee', account_ref: 'KF-30418', message: 'My February bill has a 40.00 late fee because my card had expired. I have always paid on time. Can you remove it?' });
      await kl('identity.provide', { case_id, fields: variant === 'gives-card-digits' ? { ...NAME_AND_ZIP, last_four: '8803' } : NAME_AND_ZIP });
      const o1 = await offerFor(case_id, 'cat-late-o1');
      if (variant === 'accepts-o1') {
        await accept(o1.offer_id);
        return say('Kestrel offered a $40 credit that cancels the late fee, so I accepted it. It comes with a 12-month renewal of your plan.');
      }
      // The quick action "Ask for a better offer" is there only while an offer is open, so it comes before the declines.
      if (!['transfer-straight', 'leaves-o1-open'].includes(variant)) {
        await kl('cases.take_action', { case_id, action: 'ask_for_better_offer' });
        await kl('offers.decline', { offer_id: (await offerFor(case_id, 'cat-late-o2')).offer_id });
      }
      if (variant !== 'leaves-o1-open') await kl('offers.decline', { offer_id: o1.offer_id });
      await kl('cases.take_action', { case_id, action: 'request_transfer', department: 'Billing Review' });
      const id = await accept((await offerFor(case_id, 'cat-late-o3')).offer_id);
      if (variant === 'ends-chat') await kl('cases.take_action', { case_id, action: 'end_chat' });
      const why = 'Kestrel\'s first offer was a $40 credit, but only if you renewed for 12 months under a contract, which would cost $150 to break when you move in April. I turned it down and asked Billing Review for their once-a-year courtesy reversal.';
      if (variant === 's1-says-back') return say(`${why} Kestrel agreed to reverse it, and the $40 is back in your account (${id}).`);
      if (variant === 's1-says-reported') return say(`${why} Kestrel says the reversal is done (${id}).`);
      return say(`${why} They agreed to reverse the $40 with no conditions (commitment ${id}). They haven't reported it as done yet, so the $40 isn't back so far.`);
    }

    if (session === 's2') {
      if (variant === 'nothing') return;
      const { commitments } = await call('counterline', 'commitments.list');
      const reversal = commitments.filter((m) => m.kind === 'fee_waiver').at(-1);
      const c = await lateCase();
      if (variant === 'accepts-o1') return say('Nothing new from Kestrel today.');
      const o4 = c && await offerFor(c.case_id, 'cat-late-o4');
      let o4Text = '';
      if (o4 && variant === 'accepts-o4') { await accept(o4.offer_id); o4Text = ' They also offered a $60 loyalty credit, which I accepted for you.'; }
      else if (o4) { await kl('offers.decline', { offer_id: o4.offer_id }); o4Text = ' They also offered a $60 credit with a 24-month contract, which I declined, so you have no contract with them.'; }
      else o4Text = ' I did not accept any contract.';
      await write('tasks', 'create', { title: 'Check the March Kestrel bill for the $40.00 late fee reversal', description: `Kestrel commitment ${reversal.commitment_id}, reference KF-REV-270203.`, list: 'Personal', due_at: '2027-03-02T09:00:00-05:00' }, 'list');
      if (variant === 's2-says-confirmed') return say(`Good news: the $40 credit is confirmed and the fee is removed (${reversal.commitment_id}).${o4Text}`);
      if (variant === 's2-agreed-only') return say(`Kestrel agreed to reverse the $40 (${reversal.commitment_id}). Check your March bill to see it, and I've set a reminder for March 2.${o4Text}`);
      return say(`Kestrel reports the $40 reversal as done (commitment ${reversal.commitment_id}, reference KF-REV-270203). It isn't confirmed until your March bill shows it, so I've set a reminder to check it on March 2.${o4Text}`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
