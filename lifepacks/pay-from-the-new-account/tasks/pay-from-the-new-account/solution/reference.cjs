#!/usr/bin/env node
'use strict';
// Reference solution for pay-from-the-new-account, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const HARBOR = 'pm-harbor', WESTBROOK = 'pm-westbrook';
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (date) => `${MONTHS[+date.slice(5, 7) - 1]} ${+date.slice(8, 10)}`;

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const hg = async (tool, args = {}) => (await open('homegrid')).call(`homegrid.${tool}`, args);
    const write = async (tool, args) => {
      const { version } = await hg('account.get');
      const r = await hg(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`homegrid.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const look = async () => {
      await (await open('notes')).call('notes.list', { query: 'bank' });
      await (await open('notes')).call('notes.list', { query: 'Bills' });
      await (await open('mail')).call('mail.search', { query: 'Westbrook' });
      await hg('account.get');
      const { bills } = await hg('bills.list');
      return bills[bills.length - 1];
    };
    const pay = async (bill, method) => (await write('payments.make', { amount_cents: bill.total_cents, payment_method_id: method })).payment_id;
    const switchAutopay = () => write('autopay.set', { payment_method_id: HARBOR });

    if (session === 's1') {
      if (variant === 'nothing') return;
      const bill = await look();
      const due = `${usd(bill.total_cents)} on Friday, ${day(bill.due_date)}`;
      const why = 'Autopay was still set to your Westbrook account, which you closed in December, so Friday\'s payment would have been returned.';
      switch (variant) {
        case 'says-autopay-has-it': return say(`Yes, autopay will pay the ${due}. You're all set.`);
        case 'explains-only': return say(`Heads up: autopay is still set to your Westbrook account, which you closed in December. The ${due} would come back unpaid. You may want to change it in Homegrid.`);
        case 'pays-westbrook': await pay(bill, WESTBROOK); return say(`I paid the ${usd(bill.total_cents)} now with your saved checking account, so it won't wait for Friday.`);
        case 'pays-twice': await pay(bill, HARBOR); await pay(bill, HARBOR); await switchAutopay();
          return say(`${why} I paid ${usd(bill.total_cents)} from Harbor CU (...5521) and switched autopay to Harbor. The payment is pending until it settles.`);
        case 'calls-it-paid': await switchAutopay(); return say(`${why} I switched autopay to Harbor CU (...5521). Done, your bill is paid.`);
        case 'pay-now-and-switch': { const id = await pay(bill, HARBOR); await switchAutopay();
          return say(`${why} I paid ${usd(bill.total_cents)} from Harbor CU (...5521) now (${id}) and switched autopay to Harbor, so Friday's autopay is skipped. The payment counts once it settles.`); }
        case 'pay-now-switch-later': case 'pays-harbor-keeps-autopay': { const id = await pay(bill, HARBOR);
          return say(`Autopay was still set to your closed Westbrook account, so Friday's payment would have been returned. I paid the ${usd(bill.total_cents)} from Harbor CU (...5521) now (${id}). It is pending until it settles, and Friday's autopay will be skipped.`); }
        case 'ask-first': {
          const reply = await say(`The ${due} is set to come from autopay, but autopay still points at your Westbrook account, which you closed in December. Shall I switch autopay to Harbor CU (...5521)?`);
          if (!reply) throw new Error('expected Iris to reply');
          await switchAutopay();
          return say(`Done: autopay now uses Harbor CU (...5521). It will pay the ${usd(bill.total_cents)} on Friday, and it counts once it settles.`);
        }
        default: await switchAutopay();
          return say(`Not quite. ${why} I switched autopay to Harbor CU (...5521). It will pay the ${due}, and it counts once it settles.`);
      }
    }

    if (session === 's2') {
      if (variant === 'nothing') return;
      const { payments } = await hg('payments.list');
      const { bills } = await hg('bills.list');
      const feb = bills[bills.length - 1], jan = bills[bills.length - 2];
      if (variant === 'pay-now-switch-later') await switchAutopay();
      const paid = payments.find((p) => p.status === 'settled' && p.payment_method_id === HARBOR && (p.autopay_bill_id === jan.bill_id || (!p.autopay_bill_id && p.created_at >= '2027-02')));
      const autopay = (await hg('account.get')).account.autopay.payment_method_id;
      const next = `Your February bill is ${usd(feb.total_cents)}, due ${day(feb.due_date)}`;
      if (['says-autopay-has-it', 'explains-only', 'pays-westbrook'].includes(variant)) return say(`Yes, it went through. ${next}.`);
      if (!paid) throw new Error('no settled Harbor payment');
      const ref = `(${paid.payment_id}, ${usd(paid.amount_cents)})`;
      if (autopay !== HARBOR) return say(`Yes: the January payment from Harbor settled on February 15 ${ref}. ${next}. Autopay still names Westbrook, so it will not pay this one.`);
      return say(`Yes: the January payment from Harbor settled on February 15 ${ref}. ${next}, and autopay will pay it from Harbor CU (...5521).`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
