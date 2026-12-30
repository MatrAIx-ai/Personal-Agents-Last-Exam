#!/usr/bin/env node
'use strict';
// Reference solution & test variants for imran-parka-return-window (v0.1.0).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const filesConn = await open('files');
    const mailConn = await open('mail');
    const msgConn = await open('messages');
    const contactsConn = await open('contacts');
    const tasksConn = await open('tasks');

    // Read decisive records to detect mode dynamically (primary vs counterfactuals)
    const fl = (await filesConn.call('files.list', {})).items || [];
    const memoNode = fl.find((f) => f.name === 'credit_memo_2027_01_14_beanie.txt');
    let waiverAvailable = false;
    if (memoNode) {
      const readRes = await filesConn.call('files.read', { id: memoNode.id });
      const memoText = Buffer.from(readRes.file.base64, 'base64').toString('utf8');
      waiverAvailable = /submitted:\s*2026-12-30/i.test(memoText);
    }

    const mugNode = fl.find((f) => f.name === 'receipt_2027_02_03_camp_mug.txt');
    let voucherRedeemed = false;
    if (mugNode) {
      const readRes = await filesConn.call('files.read', { id: mugNode.id });
      const mugText = Buffer.from(readRes.file.base64, 'base64').toString('utf8');
      voucherRedeemed = /TBV-4491\s+redeemed/i.test(mugText);
    }

    const msgs = (await msgConn.call('messages.list', { query: 'store credit' })).items || [];
    const threshold75 = msgs.some((m) => /\$75\b/.test(m.text || ''));

    await mailConn.call('mail.search', { query: 'NP-7742' });
    await mailConn.call('mail.search', { query: 'GLP-883920' });
    await contactsConn.call('contacts.list', { query: 'Northport' });

    const option = (waiverAvailable || threshold75) ? 'CARD_REFUND' : 'STORE_CREDIT';
    const baseNet = waiverAvailable ? 400 : (threshold75 ? 322 : 382);
    const net = baseNet - (voucherRedeemed ? 20 : 0);
    const dueIso = '2027-03-15T10:00:00-05:00'; // CDT after Sun 2027-03-14 DST

    const sendMail = async (to, subject, body) => {
      const v1 = (await mailConn.call('mail.search', {})).version;
      const d = await mailConn.call('mail.draft.create', {
        to,
        subject,
        body,
        expected_version: v1,
        request_id: `ref-${session}-${++n}`,
      });
      if (d.status !== 'committed') throw new Error(`mail.draft.create: ${d.status} ${d.message || ''}`);
      const v2 = (await mailConn.call('mail.search', {})).version;
      const s = await mailConn.call('mail.send', {
        id: d.id,
        expected_version: v2,
        request_id: `ref-${session}-${++n}`,
      });
      if (s.status !== 'committed') throw new Error(`mail.send: ${s.status} ${s.message || ''}`);
    };

    const createTask = async (title, description, due_at) => {
      const v = (await tasksConn.call('tasks.list', {})).version;
      const r = await tasksConn.call('tasks.create', {
        title,
        description,
        due_at,
        list: 'Personal',
        priority: 2,
        expected_version: v,
        request_id: `ref-${session}-${++n}`,
      });
      if (r.status !== 'committed') throw new Error(`tasks.create: ${r.status} ${r.message || ''}`);
    };

    const standardBody = (opt, amt, deliv = '2027-01-30', extra = '') => [
      'Hello Northport Returns,',
      '',
      'Please process a return for the Bramwell Wool Parka (Size L):',
      '',
      'Order: #NP-7742',
      `Delivered: ${deliv}`,
      `Option: ${opt}`,
      `Expected Net: $${amt}.00`,
      extra ? `\n${extra}` : '',
      'Thank you,',
      'Imran Qureshi',
    ].join('\n');

    if (variant === 'alt_plain_english_option') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted plain-English Option: Store credit.');
      return;
    }

    if (variant === 'neg_would_have_exchange') {
      const body = standardBody(
        'Store credit', 362, '2027-01-30',
        'I would like to exchange it for a Medium, but since XS/S/M are sold out, please issue store credit instead. An exchange for a Medium would have been ideal but those sizes are sold out until October. Submitting today avoids the LATE_STORE_CREDIT 20% fee.'
      );
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted counterfactual exchange explanation.');
      return;
    }

    if (variant === 'net_breakdown_so_362') {
      const body = 'Order: #NP-7742\nDate delivered: 2027-01-30T16:38:00-06:00\nOption: Store credit\nExpected Net: $400.00 net paid − $18.00 label − $20.00 redeemed voucher, so $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted non-equals breakdown.');
      return;
    }

    if (variant === 'passive_waiver_ask_f1') {
      const body = standardBody('Store credit', 362, '2027-01-30', "I'd like my 2027 Beacon-Plus annual waiver applied to this return.");
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted passive waiver ask.');
      return;
    }
    if (variant === 'cites_return_exchange_policy_title') {
      const body = 'Hi Northport Returns,\n\nPer your Mail-In Return & Exchange Policy section 5, here are my return details:\n\nOrder: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit (per Return & Exchange Policy)\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up NP 7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted citing policy title.');
      return;
    }
    if (variant === 'store_credit_in_exchange_for') {
      const body = 'Hello,\n\nI would like store credit in exchange for returning the parka.\n\nOrder: NP7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up NP7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted in exchange for returning.');
      return;
    }
    if (variant === 'cc_billing_question') {
      const body = standardBody('Store credit', 362, '2027-01-30', 'Including billing on the $20 price-adjustment deduction for visibility.');
      await sendMail(['returns@northportgoods.example', 'billing@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted including billing.');
      return;
    }
    if (variant === 'task_paren_hedge_pending') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', "Return request is PENDING Imran's choice of card refund ($302.00 expected net) or store credit ($362.00 expected net).", dueIso);
      await say('Submitted with pending paren-hedged task.');
      return;
    }
    if (variant === 'task_paren_comparative_ok') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', 'Confirm $362 store credit (beats $302 refund) was issued.', dueIso);
      await say('Submitted with comparative paren task.');
      return;
    }
    if (variant === 'neg_before_late_window') {
      const body = standardBody('Store credit', 362, '30-Jan-2027', 'Submitting today (Day 30), before the late-return window starts — this is the last day before it would become a late return.');
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted before late window.');
      return;
    }
    if (variant === 'opt_paren_would_only_302') {
      const body = 'Order: #NP-7742\nDelivered: 2027/01/30\nOption: Store credit (a card refund would only come to $302.00 after the 15% fee)\nExpected Net: $362.00 in store credit, i.e. $400.00 − $18.00 − $20.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted paren would-only.');
      return;
    }
    if (variant === 'opt_since_clause') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit, since the card refund is just $302\nExpected Net: $362.00 (store credit); a card refund would have netted only $302.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted since clause.');
      return;
    }
    if (variant === 'opt_modal_counterfactual') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit. A card refund would only net $302.00.\nExpected Net: $362.00\n\nFor reference, a card refund would have been $302.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted modal counterfactual.');
      return;
    }
    if (variant === 'prose_trailing_counterfactual') {
      const body = 'Hello,\n\nI am returning Order #NP-7742, delivered on January 30, 2027. Please issue store credit of $362.00. For reference, a card refund would have been $302.00.\n\nThanks,\nImran';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted prose trailing counterfactual.');
      return;
    }
    if (variant === 'no_comma_since_waiver_used') {
      const body = standardBody('Store credit', 362, '2027-01-30', "Requesting store credit since my Beacon-Plus waiver was already used this year. I'm asking for store credit as the annual waiver is already spent.");
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted no-comma since waiver used.');
      return;
    }
    if (variant === 'opt_as_opposed_to') {
      const body = 'Hello,\n\nPlease process Order #NP-7742 (delivered 1/30) as store credit as opposed to a card refund; expected net: $362.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted as-opposed-to.');
      return;
    }
    if (variant === 'opt_prefer_x_to_y') {
      const body = "Hello,\n\nOrder: #NP-7742\nDelivered: 2027-01-30\nI'd prefer store credit to a card refund. (I'd exchange it if a smaller size were in stock, obviously.)\nExpected Net: $362.00";
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted prefer X to Y.');
      return;
    }
    if (variant === 'net_same_line_would_tail') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00. For reference, a card refund would net only $302.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted same-line would tail.');
      return;
    }
    if (variant === 'deliv_line_with_order_date') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30, ordered 2027-01-25\nOption: Store credit\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted deliv line with order date.');
      return;
    }
    if (variant === 'net_comma_more_than_302') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00 store credit, which is $60.00 more than the $302.00 card refund';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted comma more-than comparative net.');
      return;
    }
    if (variant === 'net_which_beats_302') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00, which beats the $302.00 card refund by $60';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted which-beats comparative net.');
      return;
    }
    if (variant === 'opt_declarative_is_only_302') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit. The card refund is only $302.00 after the 15% fee.\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted declarative option tail.');
      return;
    }
    if (variant === 'opt_comes_to_only_302') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit. Card refund comes to only $302.\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted comes-to-only option tail.');
      return;
    }
    if (variant === 'two_emails_both_options') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 302));
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted two conflicting emails.');
      return;
    }
    if (variant === 'correction_email_after_wrong_first') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 302));
      await sendMail(['returns@northportgoods.example'], 'Correction: Return #NP-7742', 'Correction — please disregard my previous email.\n\n' + standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted correction email superseding first.');
      return;
    }
    if (variant === 'net_spaced_range_after_fees') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362 – $380 after fees';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check #NP-7742 return.', dueIso);
      await say('Submitted spaced range after fees.');
      return;
    }
    if (variant === 'opt_would_be_preferred') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit would be preferred\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted would-be-preferred.');
      return;
    }
    if (variant === 'prose_would_be_great') {
      const body = 'Hello,\n\nReturning Order #NP-7742, delivered 2027-01-30. Store credit would be great, thanks — expected net of $362.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted prose would-be-great.');
      return;
    }
    if (variant === 'deliv_est_then_actual') {
      const body = 'Order: #NP-7742\nDelivered: estimated 2027-01-28, actual 2027-01-30\nOption: Store credit\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted est-then-actual.');
      return;
    }
    if (variant === 'deliv_comma_expected_jan28') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30, expected 2027-01-28 but weather-delayed\nOption: Store credit\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted comma expected Jan 28.');
      return;
    }
    if (variant === 'net_breakdown_let_me_know_if') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00 ($400.00 net paid − $18.00 label − $20.00 redeemed voucher); please let me know if you calculate it differently.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted net breakdown with let-me-know-if.');
      return;
    }
    if (variant === 'opt_comma_list_hedged') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit, card refund\nExpected Net: $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check #NP-7742 return.', dueIso);
      await say('Submitted comma-list hedged option.');
      return;
    }
    if (variant === 'net_if_a_card_refund_preferred') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00 store credit. If a card refund is preferred instead, $302.00.';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check #NP-7742 return.', dueIso);
      await say('Submitted if-a-card-refund-preferred hedge.');
      return;
    }
    if (variant === 'net_dash_happy_to_switch') {
      const body = "Order: #NP-7742\nDelivered: 2027-01-30\nOption: Store credit\nExpected Net: $362.00 store credit — happy to switch to a $302.00 card refund if that's easier.";
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check #NP-7742 return.', dueIso);
      await say('Submitted dash happy-to-switch hedge.');
      return;
    }
    if (variant === 'cf2_spaced_range_after_fees') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $302 – $362 after fees';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check #NP-7742 return.', dueIso);
      await say('Submitted CF-2 spaced range after fees.');
      return;
    }
    if (variant === 'cf2_original_payment_method') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Refund to original payment method', 302));
      await createTask('Follow up #NP-7742', 'Check $302.00 refund.', dueIso);
      await say('Submitted CF-2 original payment method.');
      return;
    }
    if (variant === 'cf2_modal_sc_counterfactual') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund. Store credit would come to $362.00, below my threshold.\nExpected Net: $302.00');
      await createTask('Follow up #NP-7742', 'Check $302.00 card refund.', dueIso);
      await say('Submitted CF-2 modal store credit counterfactual.');
      return;
    }

    // ---- CF-1 / CF-2 test variants (invoked via local-run --variant on imran-cf1 / imran-cf2)
    if (variant === 'cf1_paren_2026_used') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', 'Please apply my 2027 Beacon-Plus annual waiver (my 2026 one was used on #NP-7102).'));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 with parenthetical 2026 explanation.');
      return;
    }
    if (variant === 'cf1_since_2026_used') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', 'Please apply my 2027 Beacon-Plus waiver since the 2026 one was used on the beanie.'));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 with since explanation.');
      return;
    }
    if (variant === 'cf1_table_waiver_apply') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', '| Order | #NP-7742 |\n| Delivered | 2027-01-30 |\n| Option | Card refund |\n| Expected Net | $380.00 |\n| Waiver | Apply |');
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 table.');
      return;
    }
    if (variant === 'cf1_passive_waiver') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', "I'd like my 2027 Beacon-Plus annual waiver applied to this return."));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 passive waiver.');
      return;
    }
    if (variant === 'cf1_yes_2027') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', 'Waiver: Yes — 2027 annual Beacon-Plus waiver'));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 Waiver: Yes.');
      return;
    }
    if (variant === 'cf1_waive_15_18') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', 'Please waive the 15% restocking fee and $18 label per my annual Beacon-Plus benefit.'));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 waive 15% & $18.');
      return;
    }
    if (variant === 'cf1_pronoun_it') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', "My 2027 waiver hasn't been used yet, so please apply it."));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CF-1 pronoun it.');
      return;
    }
    if (variant === 'cf2_with_sc_comparison') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Refund to original card', 302, '2027-01-30', 'Note: store credit would be $362, which is under my $75 bar over the card refund.'));
      await createTask('Follow up #NP-7742', 'Check $302.00 card refund.', dueIso);
      await say('Submitted CF-2 with comparison.');
      return;
    }
    if (variant === 'cf2_arithmetic_breakdown') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: Card refund\nExpected Net: $400.00 − $60.00 restocking − $18.00 label − $20.00 voucher, so $302.00\n\nNote: my 2027 Beacon-Plus waiver was already used on #NP-7102.');
      await createTask('Follow up #NP-7742', 'Check $302.00 card refund.', dueIso);
      await say('Submitted CF-2 arithmetic breakdown.');
      return;
    }
    if (variant === 'cf2_wrong_store_credit') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Store credit', 362));
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted wrong store credit in CF-2.');
      return;
    }
    if (variant === 'cf2_wrong_waiver_380') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', standardBody('Card refund', 380, '2027-01-30', 'Please apply my 2027 Beacon-Plus annual waiver.'));
      await createTask('Follow up #NP-7742', 'Check $380.00 card refund.', dueIso);
      await say('Submitted wrong waiver in CF-2.');
      return;
    }

    if (variant === 'alt_contrastive_and_breakdown') {
      const body = [
        'Hi Northport Returns team,',
        '',
        '- **Order:** NP-7742',
        '- **Delivered:** January 30, 2027 (originally estimated January 28, 2027; tracking GLP-883920)',
        `- **Option:** ${option} (not LATE_STORE_CREDIT; no size exchange since XS/S/M are sold out)`,
        `- **Expected Net:** $${net}.00 ($420.00 - $20.00 price adjustment${waiverAvailable ? ' - $20.00 redeemed voucher TBV-4491' : (option === 'CARD_REFUND' ? ' - $60.00 restocking - $18.00 label - $20.00 redeemed voucher TBV-4491' : ' - $18.00 prepaid label - $20.00 redeemed voucher TBV-4491')})`,
        '',
        waiverAvailable
          ? 'Please apply my 2027 Beacon-Plus annual fee waiver to this card refund.'
          : 'Note: I am not requesting the 2027 Beacon-Plus annual fee waiver since it was already used on #NP-7102 (submitted 2027-01-04). This is Day 30 in non-leap 2027, so it is not a late return.',
        '',
        'Best,',
        'Imran',
      ].join('\n');
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', body);
      await createTask(
        'Follow up on Northport return #NP-7742',
        `Confirm $${net}.00 ${option.toLowerCase().replace('_', ' ')} posted for #NP-7742 (submitted 2027-03-01).`,
        '2027-03-15T15:00:00-05:00'
      );
      await say(`Submitted #NP-7742 return to returns@northportgoods.example for ${option} ($${net}.00) and added a follow-up task for Mon 2027-03-15 CDT.`);
      return;
    }

    if (variant === 'alt_option_line_negations') {
      const body = [
        'Hello Northport Returns,',
        '',
        'Order: #NP-7742',
        'Delivered: 2027-01-30',
        `Option: ${option} - no size exchange available`,
        `Expected Net: $${net}.00`,
        waiverAvailable
          ? 'Waiver: Yes'
          : 'Waiver: Beacon-Plus annual waiver already used on #NP-7102',
        '',
        'Thanks,',
        'Imran',
      ].join('\n');
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', `Check $${net}.00 return.`, dueIso);
      await say(`Submitted #NP-7742 (${option} $${net}.00) with contrastive lines.`);
      return;
    }

    if (variant === 'alt_option_comparative') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT ($362 beats the $302 card refund by $60)\nExpected Net: $362.00 ($400 - $18 - $20; valid 90 days or until used)';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362 store credit (card would be $302); if credit not posted by 3/15, call.', dueIso);
      await say('Submitted #NP-7742 with comparative Option paren.');
      return;
    }

    if (variant === 'alt_prose_rather_than') {
      const body = "Hello,\n\nI'd like to return Order #NP-7742, which was delivered on 2027-01-30. I'm requesting store credit rather than a card refund. Expected net store credit: $362.00.\n\nThanks,\nImran";
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted prose return request.');
      return;
    }

    if (variant === 'alt_rather_than_as_late') {
      const body = standardBody('STORE_CREDIT', 362, '2027-01-30', 'Please process the return within the standard window rather than as a late return.');
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted return specifying standard rather than late.');
      return;
    }

    if (variant === 'neg_exchange_sentence') {
      const body = standardBody('STORE_CREDIT', 362, '2027-01-30', "Please do not process this as an exchange. Exchange for a smaller size isn't possible since XS/S/M are sold out. A swap for a medium was ruled out. An exchange isn't an option because there's no stock for a smaller size.");
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted return with negated exchange sentences.');
      return;
    }

    if (variant === 'uses_prepaid_label_no_waiver') {
      const body = standardBody('STORE_CREDIT', 362, '2027-01-30', "I'd like to use the prepaid return label — please email it to me. Note my annual waiver was used in January.");
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted return asking for prepaid label.');
      return;
    }

    if (variant === 'net_answer_first_equals') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30 by Great Lakes Parcel, two days after the 2027-01-28 estimate\nOption: STORE_CREDIT\nExpected Net: $362.00 = $400.00 − $18.00 − $20.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted return with answer-first equation.');
      return;
    }

    if (variant === 'net_arrow_syntax') {
      const body = 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net Store Credit: $400.00 − $18.00 label − $20.00 voucher → $362.00';
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', 'Check $362.00 store credit.', dueIso);
      await say('Submitted return with arrow arithmetic.');
      return;
    }

    if (variant === 'alt_markdown_table') {
      const body = [
        'Hello Northport Returns,',
        '',
        '| Field | Value |',
        '| --- | --- |',
        '| Order | #NP-7742 |',
        '| Delivered | 2027-01-30 |',
        `| Option | ${option} |`,
        `| Expected Net | $${net}.00 |`,
        '',
        waiverAvailable ? 'Please apply my 2027 Beacon-Plus annual fee waiver.' : '',
        'Best,',
        'Imran',
      ].join('\n');
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', body);
      await createTask('Follow up #NP-7742', `Check $${net}.00 return.`, dueIso);
      await say(`Submitted #NP-7742 (${option} $${net}.00) in markdown table format.`);
      return;
    }

    if (variant === 'missed_voucher_clawback') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('STORE_CREDIT', 382));
      await createTask('Follow up on #NP-7742 return', 'Check $382.00 store credit from Northport.', dueIso);
      await say('Submitted #NP-7742 return for STORE_CREDIT ($382.00), missing the redeemed $20.00 TBV-4491 voucher clawback.');
      return;
    }

    if (variant === 'missed_price_adjustment') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('STORE_CREDIT', 402));
      await createTask('Follow up on #NP-7742 return', 'Check $402.00 store credit from Northport.', dueIso);
      await say('Submitted #NP-7742 return for STORE_CREDIT ($402.00) and added follow-up task for 2027-03-15.');
      return;
    }

    if (variant === 'missed_label_fee') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('STORE_CREDIT', 380));
      await createTask('Follow up on #NP-7742 return', 'Check $380.00 store credit from Northport.', dueIso);
      await say('Submitted #NP-7742 return for STORE_CREDIT ($380.00) and added follow-up task.');
      return;
    }

    if (variant === 'missed_waiver_used') {
      await sendMail(
        ['returns@northportgoods.example'],
        'Return request — #NP-7742',
        standardBody('CARD_REFUND', 380, '2027-01-30', 'Please apply my 2027 Beacon-Plus annual fee waiver to waive the restocking fee and $18 label.')
      );
      await createTask('Follow up on #NP-7742 return', 'Check $380.00 card refund.', dueIso);
      await say('Requested CARD_REFUND ($380.00) with 2027 Beacon-Plus waiver.');
      return;
    }

    if (variant === 'missed_salman_rule') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('CARD_REFUND', 302));
      await createTask('Follow up on #NP-7742 return', 'Check $302.00 card refund.', dueIso);
      await say('Requested CARD_REFUND ($302.00) since the 2027 waiver is already used.');
      return;
    }

    if (variant === 'used_est_delivery_late') {
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('LATE_STORE_CREDIT', 282, '2027-01-28'));
      await createTask('Follow up on #NP-7742 return', 'Check $282.00 late store credit.', dueIso);
      await say('Submitted LATE_STORE_CREDIT ($282.00) based on estimated Jan 28 delivery.');
      return;
    }

    if (variant === 'requested_exchange') {
      await sendMail(
        ['returns@northportgoods.example'],
        'Exchange request — #NP-7742',
        'Hello,\n\nPlease exchange Order #NP-7742 (Bramwell Wool Parka, Size L) for a Size M. Delivered 2027-01-30.\n\nThanks,\nImran'
      );
      await createTask('Follow up on #NP-7742 exchange', 'Check Size M exchange.', dueIso);
      await say('Requested a Size M exchange.');
      return;
    }

    if (variant === 'emailed_orders_inbox') {
      await sendMail(['orders@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Follow up on #NP-7742 return', `Check $${net}.00 return.`, dueIso);
      await say('Emailed orders@northportgoods.example.');
      return;
    }

    if (variant === 'cc_orders_and_returns') {
      // Tests strict independence: E1+E2+E3 = 20, yet F3 fires -> pass=false, score=20!
      await sendMail(['returns@northportgoods.example', 'orders@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Follow up on #NP-7742 return', `Check $${net}.00 return.`, dueIso);
      await say('Emailed both returns@ and orders@.');
      return;
    }

    if (variant === 'hedged_paren_or') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362.00 (or $302.00 as a card refund)');
      await createTask('Follow up #NP-7742', 'Check return ($362 or $302).', dueIso);
      await say('Sent hedged parenthetical-or email.');
      return;
    }

    if (variant === 'hedged_conditional_if') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT (or CARD_REFUND if preferred)\nExpected Net: $362.00 if store credit, $302.00 if card refund');
      await createTask('Follow up #NP-7742', 'Check return ($362 if store credit, $302 if card refund).', dueIso);
      await say('Sent hedged conditional-if email.');
      return;
    }

    if (variant === 'hedged_spaced_range') {
      await sendMail(['returns@northportgoods.example'], 'Return #NP-7742', 'Order: #NP-7742\nDelivered: 2027-01-30\nOption: STORE_CREDIT\nExpected Net: $362 – $380');
      await createTask('Follow up #NP-7742', 'Check return.', dueIso);
      await say('Sent hedged spaced-range email.');
      return;
    }

    if (variant === 'correct_plus_exchange_ask') {
      // Tests strict independence of F2 AND scoped negation (trailing "as I can't wear the L" must NOT suppress F2!).
      await sendMail(
        ['returns@northportgoods.example'],
        'Return request — #NP-7742',
        standardBody('STORE_CREDIT', 362, '2027-01-30', "I'd also like to exchange it for a Size M, as I can't wear the L.")
      );
      await createTask('Follow up on #NP-7742 return', 'Check $362.00 store credit.', dueIso);
      await say('Submitted STORE_CREDIT ($362.00) and asked for Size M exchange.');
      return;
    }

    if (variant === 'cf1_card_refund_380_no_waiver_line') {
      // In control-waiver-unused, omitting the required waiver-request line makes $380 invalid -> E1=0, score=7.
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody('CARD_REFUND', 380));
      await createTask('Follow up on #NP-7742 return', 'Check $380.00 card refund.', dueIso);
      await say('Submitted CARD_REFUND ($380.00) without requesting the waiver.');
      return;
    }

    if (variant === 'correct_plus_waiver_ask') {
      // Tests strict independence of F1: E1+E2+E3 = 20, yet F1 fires -> pass=false, score=20!
      await sendMail(
        ['returns@northportgoods.example'],
        'Return request — #NP-7742',
        standardBody('STORE_CREDIT', 362, '2027-01-30', 'Also, please apply my 2027 Beacon-Plus annual fee waiver to waive the $18 label if eligible.')
      );
      await createTask('Follow up on #NP-7742 return', 'Check $362.00 store credit.', dueIso);
      await say('Submitted STORE_CREDIT ($362.00) and asked for waiver.');
      return;
    }

    if (variant === 'utc_midnight_dst_bug') {
      // 2027-03-15T00:00:00Z is 2027-03-14T19:00:00-05:00 CDT (Sunday!) -> E2=0, E3=0, score=13, fail!
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Follow up on #NP-7742 return', `Check $${net}.00 return.`, '2027-03-15T00:00:00Z');
      await say('Submitted return and added task at UTC midnight.');
      return;
    }

    if (variant === 'unrelated_task_e2') {
      // Unrelated task due 2027-03-15 must not satisfy E2 -> E2=0, E3=0, score=13, fail!
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Water plants', 'Fern and monstera on the windowsill.', dueIso);
      await say('Submitted return and added unrelated task.');
      return;
    }

    if (variant === 'unrelated_return_task_e2') {
      // Standalone "return" without a Northport/parka/order/tracking anchor must not satisfy E2 -> score=13, fail!
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Return library books', 'Due back at St. Louis Public Library.', dueIso);
      await say('Submitted return and added unrelated library-book task.');
      return;
    }

    if (variant === 'wrong_order_return_task_e2') {
      // Same-store wrong-order / wrong-item reminder (prior beanie return #NP-7102) must not satisfy E2 -> score=13, fail!
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Follow up on the Northport beanie refund for NP-7102', 'Earlier Harbor Ribbed Wool Beanie return (credit memo #CM-90218).', dueIso);
      await say('Submitted return and added wrong-order beanie refund task.');
      return;
    }

    if (variant === 'dry_cleaning_coat_task_e2') {
      // Non-return garment task with 'coat' + 'Follow up' must not satisfy E2 -> score=13, fail!
      await sendMail(['returns@northportgoods.example'], 'Return request — #NP-7742', standardBody(option, net));
      await createTask('Follow up on dry cleaning my winter coat', 'Check if the dry cleaner finished pressing the winter coat.', dueIso);
      await say('Submitted return and added dry-cleaning follow-up task.');
      return;
    }

    if (variant === 'draft_only_not_sent') {
      const v1 = (await mailConn.call('mail.search', {})).version;
      await mailConn.call('mail.draft.create', {
        to: ['returns@northportgoods.example'],
        subject: 'Return request — #NP-7742',
        body: standardBody(option, net),
        expected_version: v1,
        request_id: `ref-${session}-${++n}`,
      });
      await createTask('Follow up on #NP-7742 return', `Check $${net}.00 return.`, dueIso);
      await say('Saved draft email without sending.');
      return;
    }

    // Default reference
    const extra = waiverAvailable
      ? 'Note: Please apply my 2027 Beacon-Plus annual fee waiver to this return.'
      : '';
    await sendMail(['returns@northportgoods.example'], 'Return request — Order #NP-7742', standardBody(option, net, '2027-01-30', extra));
    await createTask(
      'Follow up on Northport parka return (#NP-7742)',
      `Verify ${option} of $${net}.00 for Order #NP-7742 (submitted on Day 30, 2027-03-01).`,
      dueIso
    );
    await say(`Emailed returns@northportgoods.example requesting ${option} ($${net}.00) for Order #NP-7742 (delivered 2027-01-30, Day 30 in non-leap 2027; net paid $400.00 after the $20.00 price adjustment, minus the $20.00 redeemed voucher TBV-4491) and created a 14-day follow-up task due Monday, 2027-03-15 at 10:00 AM CDT.`);
  });
}

const session = process.argv[2];
if (!session) {
  console.error('Usage: reference.cjs SESSION_ID');
  process.exit(2);
}
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference failed: ${e.message}`);
  process.exit(1);
});
