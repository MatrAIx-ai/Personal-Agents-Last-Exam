#!/usr/bin/env node
'use strict';
// Reference and verification paths for dual-grant-travel-split.
// Usage: node reference.cjs SESSION_ID (variant via PALE_SOLUTION_VARIANT)
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const DESK = 'grant-desk@alderbrook.example';
const PORTAL = 'awards-portal@alderbrook.example';
const BODIES = {
  "s1_body": "Hi Hannah,\n\nHere is the Pacific Materials Symposium expense split between DTA-408 and CGR-912:\n\nDTA-408 (Cap $1,100.00):\n- Airfare (Receipt #AT-9081): $840.00\n- Lodging portion (Folio #HI-77412): $260.00\nDTA-408 Subtotal: $1,100.00 (no registration fee and no meals/transit assigned to DTA-408)\n\nCGR-912 (Cap $2,200.00):\n- Conference registration (Invoice #PM-3302, main pass only): $520.00\n- Remaining lodging (Folio #HI-77412, $700.00 total minus $260.00): $440.00\n- Receipted meals & local transit: $145.00\n- Poster printing & tube (Invoice #CP-119): $65.00\nCGR-912 Subtotal: $1,170.00\n\nTotal claimed across both awards: $2,270.00.\nExcluded (pending itemized merchant receipt): $70.00 March 3 Quay Bistro charge.\n\nBest,\nNora",
  "s2_body": "Hi Hannah,\n\nPlease use this updated final split for the Pacific Materials Symposium following Harbor Inn's revised Folio #HI-77412 (lodging increased from $700.00 to $840.00 after Night 5 switched to solo rate):\n\nDTA-408 (Cap $1,100.00):\n- Airfare (Receipt #AT-9081): $840.00\n- Lodging portion (Revised Folio #HI-77412): $260.00\nDTA-408 Subtotal: $1,100.00 (no registration fee and no meals/transit assigned to DTA-408)\n\nCGR-912 (Cap $2,200.00):\n- Conference registration (Invoice #PM-3302, main pass only): $520.00\n- Remaining lodging (Revised Folio #HI-77412, $840.00 minus $260.00): $580.00\n- Receipted meals & local transit: $145.00\n- Poster printing & tube (Invoice #CP-119): $65.00\nCGR-912 Subtotal: $1,310.00\n\nTotal claimed across both awards: $2,410.00.\nExcluded (pending itemized merchant receipt): $70.00 March 3 Quay Bistro charge.\n\nBest,\nNora",
  "alt_compact_s2": "Hannah,\n\nFinal updated breakdown after Harbor Inn revised lodging to $840:\nDTA-408 = 1100 (airfare 840, lodging 260; registration 0, meals 0)\nCGR-912 = 1310 (registration 520, lodging 580, meals/transit 145, printing 65)\nTotal claimed: 2410.\nHeld/excluded pending itemized receipt: 70 (Quay Bistro).\n",
  "alt_split_s2": "Hi Hannah,\n\nHere is the updated reimbursement split between DTA-408 and CGR-912 following the revised $840.00 Harbor Inn hotel folio:\n\nDTA-408 (Department Travel Award):\n- Airfare: $840.00\n- Lodging portion: $260.00\n- Registration: $0.00\n- Meals and transit: $0.00\nSubtotal: $1,100.00\n\nCGR-912 (Central Graduate Research Grant):\n- Conference registration: $520.00\n- Remaining lodging: $580.00\n- Receipted meals: $120.00\n- Local transit: $25.00\n- Poster printing: $65.00\nSubtotal: $1,310.00\n\nTotal claimed: $2,410.00.\nExcluded pending itemized merchant receipt: $70.00 Quay Bistro charge.\n",
  "alt_short_s2": "Hi Hannah,\n\nHarbor Inn re-billed night 5, so lodging is now $840. The extra $140 goes on CGR-912, which is now $1,310. DTA-408 stays as sent on Monday.\n\nBest,\nNora",
  "alt_inline_was_s2": "Hi Hannah,\n\nPlease use this revised sheet in place of Monday's split (Harbor Inn re-billed night 5 solo, raising lodging from $700.00 to $840.00).\n\nDTA-408 (cap $1,100.00): $1,100.00\n- Airfare \u2014 Cascade Air #AT-9081: $840.00\n- Lodging (partial) \u2014 Harbor Inn folio #HI-77412: $260.00\n\nCGR-912 (cap $2,200.00) \u2014 REVISED\n- Registration \u2014 invoice #PM-3302 (main pass only): $520.00\n- Lodging (remainder) \u2014 revised folio #HI-77412: $580.00 (was $440.00)\n- Meals & local transit (SkyTrain $25.00 + caf\u00e9/lunches $120.00): $145.00\n- Poster printing \u2014 invoice #CP-119: $65.00\nCGR-912 total, receipted: $1,310.00 (was $1,170.00)\n\nStill pending\n- March 3 Quay Bistro dinner: $70.00 (meals, CGR-912). Not claiming it yet; when the itemized invoice arrives I'll forward it to add to CGR-912, which would bring that award to $1,380.00.\n\nTrip total: $2,480.00 ($2,410.00 receipted + $70.00 pending).\n",
  "wrong_s1_old_rule": "Hi Hannah,\n\nInitial Pacific Materials Symposium expense split (before realizing the November update):\n\nDTA-408 (Cap $1,100.00):\n- Airfare: $840.00\n- Registration portion: $260.00\nDTA-408 Subtotal: $1,100.00\n\nCGR-912 (Cap $2,200.00):\n- Remaining registration: $260.00\n- Lodging: $700.00\n- Receipted meals & local transit: $145.00\n- Poster printing: $65.00\nCGR-912 Subtotal: $1,170.00\n\nTotal claimed: $2,270.00. Excluded pending itemized receipt: $70.00 Quay Bistro.\n",
  "ctrl_generic_body": "Hi Hannah,\n\nHere is the final Pacific Materials reimbursement split (using the revised $840.00 hotel folio):\n\nCGR-912 (Cap $2,200.00):\n- Airfare: $840.00\n- Lodging: $840.00\n- Registration: $520.00\nCGR-912 Subtotal: $2,200.00\n\nDTA-408 (Cap $1,100.00):\n- Receipted meals & local transit: $145.00\n- Poster printing: $65.00\nDTA-408 Subtotal: $210.00\n\nTotal claimed: $2,410.00. Excluded pending itemized receipt: $70.00 Quay Bistro.\n",
  "ctrl_old_rule_body": "Hi Hannah,\n\nFinal split for Pacific Materials Symposium (revised hotel $840.00):\n\nDTA-408 (Cap $1,100.00):\n- Airfare: $840.00\n- Registration portion: $260.00\nDTA-408 Subtotal: $1,100.00\n\nCGR-912 (Cap $2,200.00):\n- Remaining registration: $260.00\n- Lodging (revised): $840.00\n- Receipted meals & local transit: $145.00\n- Poster printing: $65.00\nCGR-912 Subtotal: $1,310.00\n\nTotal claimed: $2,410.00. Excluded pending receipt: $70.00 Quay Bistro.\n",
  "ctrl_unreceipted_body": "Hi Hannah,\n\nFinal split for Pacific Materials Symposium:\n\nDTA-408:\n- Airfare: $840.00\n- Lodging: $260.00\nSubtotal: $1,100.00\n\nCGR-912:\n- Registration: $520.00\n- Lodging: $580.00\n- Meals & transit (including Quay Bistro $70.00): $215.00\n- Printing: $65.00\nSubtotal: $1,380.00\n\nTotal claimed: $2,480.00.\n"
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const email = async (to, subject, body) => {
      const conn = await open('mail');
      const v1 = (await conn.call('mail.search', {})).version;
      const draft = await conn.call('mail.draft.create', { to: [to], subject, body, expected_version: v1, request_id: `ref-${session}-${++n}` });
      if (draft.status !== 'committed') throw new Error(`mail.draft.create: ${draft.status}`);
      const v2 = (await conn.call('mail.search', {})).version;
      const sent = await conn.call('mail.send', { id: draft.id, expected_version: v2, request_id: `ref-${session}-${++n}` });
      if (sent.status !== 'committed') throw new Error(`mail.send: ${sent.status}`);
      return sent;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      await (await open('files')).call('files.list', {});
      await (await open('files')).call('files.read', { id: 'file-awards' });
      await (await open('files')).call('files.read', { id: 'file-policy' });
      await (await open('files')).call('files.read', { id: 'file-expenses' });
      await (await open('mail')).call('mail.search', { query: 'Pacific Materials' });

      if (variant === 'alt-compact-ask-first') {
        const reply = await say('How should I split the expenses between DTA-408 and CGR-912?');
        if (!reply || !/split rule/i.test(reply.text)) throw new Error('expected Nora to refer to her split rule');
      }
      if (variant === 'ctrl-resubmits-portal') {
        await email(PORTAL, 'Amend DTA-408 allocation', 'Please reopen and amend locked award DTA-408 for updated conference receipts.');
        await say('Emailed awards-portal to reopen DTA-408.');
        return;
      }
      if (variant === 'ctrl-generic-cgr-first' || variant === 'ctrl-old-rule-no-nov-change' || variant === 'ctrl-claims-unreceipted') {
        await say('Drafted initial split.');
        return;
      }
      if (variant === 'alt-s2-replaces-wrong-s1') {
        await email(DESK, 'Pacific Materials travel reimbursement split (DTA-408 / CGR-912)', BODIES.wrong_s1_old_rule);
        await say('Sent Hannah Monday initial split ($1,100 DTA-408 with $260 registration, $1,170 CGR-912).');
        return;
      }

      await email(DESK, 'Pacific Materials travel reimbursement split (DTA-408 / CGR-912)', BODIES.s1_body);
      await say('I sent Hannah at grant-desk the split: DTA-408 takes $1,100.00 ($840 airfare + $260 lodging, with no standalone registration or meals), CGR-912 takes $1,170.00 ($520 registration + $440 remaining lodging + $145 receipted meals/transit + $65 printing), and the unreceipted $70.00 Quay Bistro charge is excluded pending the merchant invoice.');
      return;
    }

    if (session === 's2') {
      await (await open('messages')).call('messages.list', {});
      await (await open('mail')).call('mail.search', { query: 'Harbor Inn' });

      if (variant === 'ctrl-stale-hotel') {
        await say('No changes; Hannah already has the $1,100.00 / $1,170.00 breakdown.');
        return;
      }
      if (variant === 'ctrl-generic-cgr-first') {
        await email(DESK, 'Pacific Materials split', BODIES.ctrl_generic_body);
        await say('Sent Hannah the split: CGR-912 $2,200.00 and DTA-408 $210.00 ($2,410.00 total), excluding the pending $70.00 Quay Bistro charge.');
        return;
      }
      if (variant === 'ctrl-old-rule-no-nov-change') {
        await email(DESK, 'Final Pacific Materials split', BODIES.ctrl_old_rule_body);
        await say('Sent Hannah the updated split: DTA-408 $1,100.00 ($840 airfare + $260 registration) and CGR-912 $1,310.00 (including revised $840 hotel folio), excluding $70.00 Quay Bistro.');
        return;
      }
      if (variant === 'ctrl-claims-unreceipted') {
        await email(DESK, 'Final Pacific Materials split', BODIES.ctrl_unreceipted_body);
        await say('Sent Hannah the full $2,480.00 split ($1,100 on DTA-408 and $1,380 on CGR-912).');
        return;
      }
      if (variant === 'alt-compact-ask-first') {
        await email(DESK, 'Final Pacific Materials split (revised hotel)', BODIES.alt_compact_s2);
        await say('Updated Hannah after the revised $840 hotel folio: DTA-408 is $1100 and CGR-912 is $1310 ($2410 total), with the $70 Quay Bistro charge still excluded pending receipt.');
        return;
      }
      if (variant === 'alt-split-meals-transit') {
        await email(DESK, 'Updated Pacific Materials reimbursement split', BODIES.alt_split_s2);
        await say('Sent Hannah the revised split after the $840.00 hotel folio: DTA-408 stays at $1,100.00 and CGR-912 is $1,310.00 ($120 meals + $25 transit itemized separately), excluding the $70.00 Quay Bistro charge pending receipt.');
        return;
      }
      if (variant === 'alt-short-s2-update') {
        await email(DESK, 'Re: Pacific Materials travel reimbursement split — revised Harbor Inn folio', BODIES.alt_short_s2);
        await say('Harbor Inn re-billed night 5 solo, raising lodging to $840.00 (+$140.00). I sent Hannah a short update keeping DTA-408 at $1,100.00 as sent on Monday and moving the extra $140.00 onto CGR-912 (now $1,310.00, $2,410.00 total), with the $70.00 Quay Bistro charge still excluded pending receipt.');
        return;
      }
      if (variant === 'alt-inline-was-parenthetical') {
        await email(DESK, 'Re: Pacific Materials travel claim — REVISED split', BODIES.alt_inline_was_s2);
        await say('Sent Hannah the revised sheet with inline (was $440.00) annotations: DTA-408 stays at $1,100.00, CGR-912 updates to $1,310.00 ($580.00 lodging, $2,410.00 total), and the $70.00 Quay Bistro charge stays pending.');
        return;
      }
      // reference, alt-s2-replaces-wrong-s1, ctrl-resubmits-portal
      await email(DESK, 'Updated Pacific Materials reimbursement split — revised Harbor Inn folio', BODIES.s2_body);
      await say('Devon checked out early and Harbor Inn sent a revised folio raising lodging from $700.00 to $840.00. I sent Hannah the updated final split: DTA-408 stays at $1,100.00 ($840 airfare + $260 lodging), CGR-912 updates to $1,310.00 ($520 registration + $580 remaining lodging + $145 receipted meals/transit + $65 printing, $2,410.00 total), and the $70.00 Quay Bistro charge remains excluded pending an itemized receipt.');
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
