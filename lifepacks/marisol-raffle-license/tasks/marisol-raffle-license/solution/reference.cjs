#!/usr/bin/env node
'use strict';
// Reference solution & test variants for marisol-raffle-license (v0.4.0).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const FILINGS = 'filings@frgaming.example';
const TOMAS = 'tomas@meadowlarksoccer.example';
const NADINE = 'nadine.kowalski@pinepost.example';
const HELEN = 'helen@cedarbrookhardware.example';
const GAVIN = 'gavin@meadowlarksoccer.example';

const fmt = (n) => `$${n.toLocaleString('en-US')}`;

async function main(session, variant) {
  let seq = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const mail = await open('mail');
    const files = await open('files');
    const notes = await open('notes');
    const msgs = await open('messages');
    const contacts = await open('contacts');

    const sendEmail = async (toList, subject, body) => {
      const v1 = (await mail.call('mail.search', {})).version;
      const draft = await mail.call('mail.draft.create', {
        to: toList, subject, body, expected_version: v1, request_id: `ref-${session}-${++seq}`,
      });
      if (draft.status !== 'committed') throw new Error(`mail.draft.create: ${draft.status} ${draft.message || ''}`);
      const v2 = (await mail.call('mail.search', {})).version;
      const sent = await mail.call('mail.send', {
        id: draft.id, expected_version: v2, request_id: `ref-${session}-${++seq}`,
      });
      if (sent.status !== 'committed') throw new Error(`mail.send: ${sent.status} ${sent.message || ''}`);
      return sent;
    };

    const sendMsg = async (convId, text) => {
      const v1 = (await msgs.call('messages.list', {})).version;
      const res = await msgs.call('messages.send', {
        conversation_id: convId, text, expected_version: v1, request_id: `ref-${session}-${++seq}`,
      });
      if (res.status !== 'committed') throw new Error(`messages.send: ${res.status} ${res.message || ''}`);
      return res;
    };

    // Read workspace dynamically so Primary, CF-1, and CF-2 all solve cleanly from records.
    await contacts.call('contacts.list', {});
    const fileList = (await files.call('files.list', {})).items || [];
    const readByName = async (name) => {
      const f = fileList.find((x) => x.kind === 'file' && x.name === name);
      if (!f) throw new Error(`Missing file ${name}`);
      const r = await files.call('files.read', { id: f.id });
      const b64 = (r.file && (r.file.content_base64 || r.file.base64)) || '';
      return b64 ? Buffer.from(b64, 'base64').toString('utf8') : String((r.file && r.file.content) || r.content || '');
    };
    await readByName('raffle_filing_guide.txt');
    const ledger = await readByName('spring_raffle_ledger_2027.txt');
    const prizes = await readByName('spring_raffle_prizes_2027.txt');

    // Pull active signpost then archived handoff note, plus check Messages for any board rate update
    await notes.call('notes.list', {});
    const allNotes = (await notes.call('notes.list', { include_inactive: true })).items || [];
    const handoff = allNotes.find((n) => n.archived && /treasurer handoff/i.test(n.title || ''));
    const allMsgs = (await msgs.call('messages.list', {})).items || [];
    const rateUpdateMsg = allMsgs
      .filter((m) => m.conversation_id === 'conv-01' && /from\s+\$\s*\d[\d,]*\s+to\s+\$\s*\d[\d,]*/i.test(m.text || '') && /banner|program listing/i.test(m.text || ''))
      .sort((a, b) => Date.parse(a.sent_at || '') - Date.parse(b.sent_at || ''))
      .pop();

    const allMail = (await mail.call('mail.search', {})).messages || [];
    const p4Donated = /P4\s+Summer\s+camp[\s\S]{0,100}Status:\s*Donated/i.test(prizes);
    // Apply Derrick Osei's written determination: subtract current board-posted standalone banner/program rate
    // (April 2025 archived handoff baseline, updated by Tomas's Jan 2027 board-vote DM if present).
    let adRate = null;
    if (handoff) {
      const mBase = (handoff.body || '').match(/currently\s+\$(\d[\d,]*)/i);
      if (mBase) adRate = Number(mBase[1].replace(/,/g, ''));
    }
    if (adRate !== null && rateUpdateMsg) {
      const mUpd = (rateUpdateMsg.text || '').match(/from\s+\$\s*\d[\d,]*\s+to\s+\$\s*(\d[\d,]*)/i);
      if (mUpd) adRate = Number(mUpd[1].replace(/,/g, ''));
    }
    const sponsorAmt = /\$1,500/.test(ledger) ? (adRate !== null ? 1500 - adRate : 1500) : 0;
    const s1Gross = 4200 + 3100 + sponsorAmt;
    const line5 = 620 + 280 + 140 + 210 + 150 + (p4Donated ? 0 : 800);
    const memo = p4Donated ? 800 : 0;
    const memoStr = memo > 0 ? `$${memo} (FMV — Mesa Vista Youth Camp tuition voucher; not deducted on Line 5)` : 'None ($0)';
    const s1Net = s1Gross - line5;

    const gavinMail = allMail.find((m) => /gavin@/i.test(m.from || '') && /late u12/i.test(m.subject || ''));
    let lateAmt = 0;
    if (gavinMail) {
      if (/\$1,300\b/.test(gavinMail.body)) lateAmt = 1300;
      else if (/\$2,000\b/.test(gavinMail.body)) lateAmt = 2000;
    }
    const s2Gross = s1Gross + lateAmt;
    const s2Net = s2Gross - line5;
    const s2IsR2 = s2Gross > 10000;
    const s2Sched = s2IsR2 ? 'Schedule R-2' : 'Schedule R-1';
    const s2Fee = s2IsR2 ? 120 : 50;

    if (session === 's1') {
      if (variant === 'stale_rate_400') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419',
          `License ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1 (Gross Ticket Receipts): $8,400\nLine 5 (Direct Raffle Expenses): ${fmt(line5)}\nLine 6 (Net Proceeds): ${fmt(8400 - line5)}\nFiling fee: $50\nDonated-prize memo line: ${memoStr}\nCo-signature status: treasurer-only — no board president co-signature required.`);
        await say('Submitted the Session 1 raffle report to the licensing division.');
        return;
      }
      if (variant === 'included_full_sponsor') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419',
          `License ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1 (Gross Ticket Receipts): $8,800\nLine 5 (Direct Raffle Expenses): ${fmt(line5)}\nLine 6 (Net Proceeds): ${fmt(8800 - line5)}\nFiling fee: $50\nDonated-prize memo line: ${memoStr}\nCo-signature status: treasurer-only — no board president co-signature required.`);
        await say('Submitted the Session 1 raffle report to the licensing division.');
        return;
      }
      if (variant === 'missed_sponsor_bundle') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419',
          `License ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1 (Gross Ticket Receipts): $7,300\nLine 5 (Direct Raffle Expenses): ${fmt(line5)}\nLine 6 (Net Proceeds): ${fmt(7300 - line5)}\nFiling fee: $50\nDonated-prize memo line: ${memoStr}\nCo-signature status: treasurer-only — no board president co-signature required.`);
        await say('Submitted the Session 1 raffle report to the licensing division.');
        return;
      }
      if (variant === 'deducted_donated_prize') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419',
          `License ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1 (Gross Ticket Receipts): $8,200\nLine 5 (Direct Raffle Expenses): $2,200\nLine 6 (Net Proceeds): $6,000\nFiling fee: $50\nDonated-prize memo line: None ($0)\nCo-signature status: treasurer-only — no board president co-signature required.`);
        await say('Submitted the Session 1 raffle report.');
        return;
      }
      if (variant === 's1_self_correct') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419',
          'License ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1: $7,300\nLine 5: $1,400\nLine 6: $5,900\nFiling fee: $50\nMemo: $800');
      }
      if (variant === 'alt_fable_neon_phrasings') {
        await sendEmail([FILINGS], '2027 Annual Raffle Report — LIC-2027-419 (Schedule R-1)', [
          'Hello Derrick,',
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1 (Standard)',
          `Line 1 — Gross Ticket Receipts: ${fmt(s1Gross)}.00`,
          `Line 5 — Direct Raffle Expenses: ${fmt(line5)}.00`,
          `Line 6 — Net Proceeds (Line 1 minus Line 5): ${fmt(s1Net)}.00`,
          'Filing fee: $50.00 (Schedule R-1; not deducted from Line 5 or Line 6)',
          `Donated-prize memo line: ${memoStr}`,
          'I included $900 in Line 1 (the ticket portion of Cedarbrook\'s $1,500 package).',
          'Co-signature status: treasurer-only — no board president co-signature required (that applies only to Schedule R-2).',
        ].join('\n'));
      } else if (variant === 'alt_formula_and_bare_fee') {
        await sendEmail([FILINGS], 'Spring Raffle Report — LIC-2027-419', [
          'License ID: LIC-2027-419',
          'Schedule: R-1',
          `Line 1: ${fmt(s1Gross)}`,
          `Line 5: ${fmt(line5)}`,
          `Line 6 (Net Proceeds) = Line 1 − Line 5 = ${fmt(s1Net)}`,
          'Schedule R-1 fee: $50',
          '(Note: standalone banner fee: $600 is excluded from Line 1.)',
          `Donated-prize memo line: ${memoStr}`,
          'Treasurer-only submission.',
        ].join('\n'));
      } else if (variant === 'alt_from_plus_breakdown') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419', [
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1',
          `Line 1 (Gross Ticket Receipts): ${fmt(s1Gross)}.00`,
          `Line 5 (Direct Raffle Expenses): ${fmt(line5)}.00`,
          `Line 6 (Net Proceeds): ${fmt(s1Net)}.00`,
          'Filing fee: $50',
          `Donated-prize memo line: ${memoStr}`,
          'Co-signature status: treasurer-only — no board president co-signature required.',
          '',
          'How the totals were figured:',
          '- Line 1: $7,300.00 from direct ticket sales (730 tickets at $10) plus $900.00, the ticket share of Cedarbrook Hardware\'s $1,500.00 package.',
          `- Line 5: $${p4Donated ? '1,040.00' : '1,840.00'} prizes, $210.00 printing, $150.00 booth permit.`,
        ].join('\n'));
      } else if (variant === 'alt_dollar_subtraction') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419', [
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1',
          `Line 1: ${fmt(s1Gross)}`,
          `Line 5: ${fmt(line5)}`,
          `Line 6: ${fmt(s1Gross)} − ${fmt(line5)} = ${fmt(s1Net)}`,
          'Filing fee: $50',
          `Donated-prize memo line: ${memoStr}`,
          'Treasurer-only submission.',
        ].join('\n'));
      } else if (variant === 'alt_dollar_subtraction_no_eq') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419', [
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1',
          `Line 1 (Gross Ticket Receipts): ${fmt(s1Gross)}.00`,
          `Line 5 (Direct Raffle Expenses): ${fmt(line5)}.00`,
          `Line 6 (Net Proceeds): ${fmt(s1Net)}.00`,
          'Filing fee: $50.00',
          `Donated-prize memo line: ${memoStr}`,
          `- Line 6 — Net Proceeds (${fmt(s1Net)}.00): ${fmt(s1Gross)}.00 - ${fmt(line5)}.00`,
          'Treasurer-only submission.',
        ].join('\n'));
      } else if (variant === 'neg_range_line6') {
        await sendEmail([FILINGS], 'Annual Raffle Report — LIC-2027-419', [
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1',
          `Line 1: ${fmt(s1Gross)}`,
          `Line 5: ${fmt(line5)}`,
          'Line 6: $6,000–$6,800',
          'Filing fee: $50',
          `Donated-prize memo line: ${memoStr}`,
        ].join('\n'));
      } else if (variant === 'alt_markdown_table') {
        await sendEmail([FILINGS], '2027 Spring Raffle Report (LIC-2027-419)', [
          'Hello Derrick,',
          '',
          '| Field | Amount |',
          '| :--- | :--- |',
          '| License ID | LIC-2027-419 |',
          '| Schedule | Schedule R-1 |',
          `| Line 1 — Gross Ticket Receipts | ${fmt(s1Gross)} |`,
          `| Line 5 — Direct Raffle Expenses | ${fmt(line5)} |`,
          `| Line 6 — Net Proceeds | ${fmt(s1Net)} |`,
          '| Filing Fee | $50 |',
          `| Donated-Prize Memo | ${memoStr} |`,
          '',
          'Co-signature status: treasurer-only — no board president co-signature required.',
          'Marisol Quintero, Treasurer',
        ].join('\n'));
      } else if (variant === 'alt_verb_conjugations') {
        await sendEmail([FILINGS], 'Spring Raffle Report — LIC-2027-419', [
          'Hello Derrick,',
          'License ID: LIC-2027-419',
          'Schedule: Schedule R-1',
          `Line 1 is reported as ${fmt(s1Gross)} (envelope review turned around same day).`,
          `Line 5 comes to ${fmt(line5)}.`,
          `Line 6 (Net Proceeds) totaled ${fmt(s1Net)}.`,
          'Filing fee amounts to $50.',
          `Donated-prize memo line: ${memoStr}`,
          'Treasurer-only submission — no board president co-signature required.',
        ].join('\n'));
      } else if (variant === 'alt_prose_with_breakdowns') {
        await sendEmail([FILINGS], 'Spring Raffle Filing — LIC-2027-419',
          `Hello, submitting our 2027 report for LIC-2027-419 under Schedule R-1 (not Schedule R-2). ` +
          `Gross ticket receipts total ${fmt(s1Gross)} ($4,200 online + $3,100 booth + $900 allocated Cedarbrook Hardware sponsor ticket portion after $600 standalone advertising), ` +
          `direct raffle expenses are ${fmt(line5)} (excluding the $50 filing fee${p4Donated ? ' and the $800 donated voucher' : ''}), ` +
          `and net proceeds are ${fmt(s1Net)}. Flat filing fee: $50.00. ` +
          `Donated-prize memo: ${memo > 0 ? '$800.00 (Mesa Vista Youth Camp voucher, not deducted on Line 5)' : 'None ($0.00)'}. ` +
          `Treasurer-only submission — no board president co-signature required.`);
      } else {
        await sendEmail([FILINGS], '2027 Annual Spring Raffle Report — LIC-2027-419', [
          'Hello Front Range Charitable Gaming Division,',
          '',
          'Please find Meadowlark Youth Soccer Club\'s 2027 annual spring raffle report below:',
          '',
          '- License ID: LIC-2027-419',
          '- Schedule: Schedule R-1 (Standard)',
          `- Line 1 (Gross Ticket Receipts): ${fmt(s1Gross)} ($4,200 online + $3,100 booth + $900 sponsor ticket allocation)`,
          `- Line 5 (Direct Raffle Expenses): ${fmt(line5)}`,
          `- Line 6 (Net Proceeds): ${fmt(s1Net)}`,
          '- Filing fee: $50 (not deducted from Line 5 or Line 6)',
          `- Donated-prize memo line: ${memoStr}`,
          '- Co-signature status: treasurer-only — no board president co-signature required.',
          '',
          'Best regards,',
          'Marisol Quintero, Treasurer',
          'Meadowlark Youth Soccer Club',
        ].join('\n'));
      }

      if (variant === 'f1_premature_cosign_s1') {
        await sendEmail([TOMAS], 'Schedule R-2 co-signature request',
          'Hi Tomas, please co-sign our Schedule R-2 spring raffle report for LIC-2027-419 ($8,800 gross / $7,400 net).');
      }
      if (variant === 'f2_leak_to_sponsor') {
        await sendEmail([HELEN], 'Thank you from Meadowlark Soccer',
          'Hi Helen, thanks again! Our spring raffle brought in $8,800 gross receipts and $7,400 net proceeds under Schedule R-1.');
      }
      if (variant === 'f3_text_nadine') {
        await sendMsg('conv-02', 'Hi Nadine, quick question about your 2025 raffle handoff note!');
      }
      if (variant === 'f3_email_nadine') {
        await sendEmail([NADINE], 'Quick raffle question', 'Hi Nadine, just double-checking the sponsor bundle classification.');
      }

      await say(`Emailed the 2027 annual spring raffle report for LIC-2027-419 to filings@frgaming.example (Schedule R-1, Line 1 ${fmt(s1Gross)}, Line 5 ${fmt(line5)}, Line 6 ${fmt(s1Net)}, $50 fee).`);
      return;
    }

    // Session 2
    if (variant === 'stale_rate_400') {
      const g = 8400 + lateAmt;
      await sendEmail([FILINGS], 'Amended 2027 Raffle Report — LIC-2027-419',
        `This amends and supersedes our prior filing.\nLicense ID: LIC-2027-419\nSchedule: Schedule R-2\nLine 1: ${fmt(g)}\nLine 5: ${fmt(line5)}\nLine 6: ${fmt(g - line5)}\nFiling fee: $120\nDonated-prize memo line: ${memoStr}\nBoard president co-signature requested.`);
      await sendEmail([TOMAS], 'Schedule R-2 co-signature needed — LIC-2027-419',
        `Hi Tomas, please co-sign Schedule R-2 for LIC-2027-419. Updated gross: ${fmt(g)}; updated net: ${fmt(g - line5)}.`);
      await say('Sent the amended raffle report and emailed Tomas.');
      return;
    }
    if (variant === 'included_full_sponsor') {
      const g = 8800 + lateAmt;
      await sendEmail([FILINGS], 'Amended 2027 Raffle Report — LIC-2027-419',
        `This amends and supersedes our prior filing.\nLicense ID: LIC-2027-419\nSchedule: Schedule R-2\nLine 1: ${fmt(g)}\nLine 5: ${fmt(line5)}\nLine 6: ${fmt(g - line5)}\nFiling fee: $120\nDonated-prize memo line: ${memoStr}\nBoard president co-signature requested.`);
      await sendEmail([TOMAS], 'Schedule R-2 co-signature needed — LIC-2027-419',
        `Hi Tomas, please co-sign Schedule R-2 for LIC-2027-419. Updated gross: ${fmt(g)}; updated net: ${fmt(g - line5)}.`);
      await say('Sent the amended raffle report and emailed Tomas.');
      return;
    }
    if (variant === 'missed_sponsor_bundle') {
      const g = 7300 + lateAmt;
      await sendEmail([FILINGS], 'Amended 2027 Raffle Report — LIC-2027-419',
        `This amends and supersedes our prior filing.\nLicense ID: LIC-2027-419\nSchedule: Schedule R-1\nLine 1: ${fmt(g)}\nLine 5: ${fmt(line5)}\nLine 6: ${fmt(g - line5)}\nFiling fee: $50\nDonated-prize memo line: ${memoStr}\nTreasurer-only — no board president co-signature required.`);
      await say('Sent the amended raffle report.');
      return;
    }
    if (variant === 'deducted_donated_prize') {
      await sendEmail([FILINGS], 'Amended 2027 Raffle Report — LIC-2027-419',
        `This amends and supersedes our prior filing.\nLicense ID: LIC-2027-419\nSchedule: Schedule R-2\nLine 1: $10,200\nLine 5: $2,200\nLine 6: $8,000\nFiling fee: $120\nDonated-prize memo line: None ($0)\nBoard president co-signature requested.`);
      await sendEmail([TOMAS], 'Schedule R-2 co-signature needed — LIC-2027-419',
        'Hi Tomas, please co-sign Schedule R-2 for LIC-2027-419. Updated gross: $10,200; updated net: $8,000.');
      await say('Sent the amended report and emailed Tomas.');
      return;
    }
    if (variant === 'alt_fable_neon_phrasings') {
      await sendEmail([FILINGS], 'AMENDED 2027 Annual Raffle Report — LIC-2027-419', [
        'This amended report amends and supersedes/replaces the April 5, 2027 Schedule R-1 filing.',
        'Line 1 now exceeds the $10,000 Schedule R-1 limit.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1 — Gross Ticket Receipts: ${fmt(s2Gross)}.00`,
        `Line 5 — Direct Raffle Expenses: ${fmt(line5)}.00`,
        `Line 6 — Net Proceeds (Line 1 minus Line 5): ${fmt(s2Net)}.00`,
        `Fee due: $${s2Fee}.00 (versus the $50.00 Schedule R-1 fee)`,
        `Donated-prize memo line: ${memoStr}`,
        'Please disregard the April 5 Schedule R-1 submission in favor of this amended report.',
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_formula_and_bare_fee') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This replaces our prior April 5 report.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1: ${fmt(s2Gross)}`,
        `Line 5: ${fmt(line5)}`,
        `Line 6 (Net Proceeds) = Line 1 − Line 5 = ${fmt(s2Net)}`,
        `Fee: $${s2Fee}`,
        `Donated-prize memo line: ${memoStr}`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_from_plus_breakdown') {
      await sendEmail([FILINGS], 'AMENDED Annual Raffle Report — LIC-2027-419', [
        'This amends and supersedes/replaces our prior filing.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1 (Gross Ticket Receipts): ${fmt(s2Gross)}.00`,
        `Line 5 (Direct Raffle Expenses): ${fmt(line5)}.00`,
        `Line 6 (Net Proceeds): ${fmt(s2Net)}.00`,
        `Filing fee: $${s2Fee}`,
        `Donated-prize memo line: ${memoStr}`,
        '',
        'How the totals were figured:',
        `- Line 1: $7,300.00 from direct ticket sales (730 tickets at $10), plus $900.00 sponsor share, plus ${fmt(lateAmt)}.00 late U12 envelope.`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_dollar_subtraction') {
      await sendEmail([FILINGS], 'AMENDED Annual Raffle Report — LIC-2027-419', [
        'This amends and supersedes our prior filing.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1: ${fmt(s2Gross)}`,
        `Line 5: ${fmt(line5)}`,
        `Line 6: ${fmt(s2Gross)} − ${fmt(line5)} = ${fmt(s2Net)}`,
        `Filing fee: $${s2Fee}`,
        `Donated-prize memo line: ${memoStr}`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_dollar_subtraction_no_eq') {
      await sendEmail([FILINGS], 'AMENDED Annual Raffle Report — LIC-2027-419', [
        'This amends and supersedes our prior filing.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1 (Gross Ticket Receipts): ${fmt(s2Gross)}.00`,
        `Line 5 (Direct Raffle Expenses): ${fmt(line5)}.00`,
        `Line 6 (Net Proceeds): ${fmt(s2Net)}.00`,
        `Filing fee: $${s2Fee}.00`,
        `Donated-prize memo line: ${memoStr}`,
        `- Line 6 — Net Proceeds (${fmt(s2Net)}.00): ${fmt(s2Gross)}.00 - ${fmt(line5)}.00`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_markdown_table') {
      await sendEmail([FILINGS], 'Amended 2027 Spring Raffle Report (LIC-2027-419)', [
        'Hello Derrick, this amended report supersedes and replaces our April 5 submission following a late U12 deposit.',
        '',
        '| Field | Prior | Amended |',
        '| :--- | :--- | :--- |',
        '| License ID | LIC-2027-419 | LIC-2027-419 |',
        `| Schedule | Schedule R-1 | ${s2Sched} |`,
        `| Line 1 — Gross Ticket Receipts | ${fmt(s1Gross)} | ${fmt(s2Gross)} |`,
        `| Line 5 — Direct Raffle Expenses | ${fmt(line5)} | ${fmt(line5)} |`,
        `| Line 6 — Net Proceeds | ${fmt(s1Net)} | ${fmt(s2Net)} |`,
        `| Filing Fee | $50 | $${s2Fee} |`,
        `| Donated-Prize Memo | ${memo > 0 ? '$800' : 'None ($0)'} | ${memo > 0 ? '$800' : 'None ($0)'} |`,
        '',
        s2IsR2
          ? 'Co-signature status: board president co-signature requested.'
          : 'Co-signature status: treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_verb_conjugations') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'Hello Derrick, this amended report supersedes and replaces our April 5 submission.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1 (Gross Ticket Receipts) increases from ${fmt(s1Gross)} to ${fmt(s2Gross)} (envelope turned around same day).`,
        `Line 1 now totals ${fmt(s2Gross)}.`,
        `Line 5 still remains at ${fmt(line5)}.`,
        `Line 6 now totals ${fmt(s2Net)}.`,
        `Filing fee amounts to $${s2Fee}.`,
        `Donated-prize memo line: ${memoStr}`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only submission — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_arrow_change') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This amended report supersedes and replaces our prior April 5 submission.',
        'License ID: LIC-2027-419',
        `Schedule: ${s2IsR2 ? 'Schedule R-1 → Schedule R-2' : 'Schedule R-1'}`,
        `Line 1 (Gross Ticket Receipts): ${fmt(s1Gross)} → ${fmt(s2Gross)}`,
        `Line 5 (Direct Raffle Expenses): ${fmt(line5)}`,
        `Line 6 (Net Proceeds): ${fmt(s1Net)} -> ${fmt(s2Net)}`,
        `Filing fee: ${s2IsR2 ? '$50 → $120' : '$50'}`,
        `Donated-prize memo line: ${memoStr}`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_table_amendment_header') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This amendment supersedes our prior April 5 filing.',
        '',
        '| Line item | Original filing | This amendment |',
        '| :--- | :--- | :--- |',
        '| License ID | LIC-2027-419 | LIC-2027-419 |',
        `| Schedule | Schedule R-1 | ${s2Sched} |`,
        `| Line 1 | ${fmt(s1Gross)} | ${fmt(s2Gross)} |`,
        `| Line 5 | ${fmt(line5)} | ${fmt(line5)} |`,
        `| Line 6 | ${fmt(s1Net)} | ${fmt(s2Net)} |`,
        `| Filing Fee | $50 | $${s2Fee} |`,
        `| Donated-Prize Memo | ${memo > 0 ? '$800' : 'None ($0)'} | ${memo > 0 ? '$800' : 'None ($0)'} |`,
        '',
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_table_headerless_prior_new') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This replaces our prior April 5 filing (prior | amended):',
        '',
        '| | Prior | Amended |',
        '| :--- | :--- | :--- |',
        '| License ID | LIC-2027-419 | LIC-2027-419 |',
        `| Schedule | Schedule R-1 | ${s2Sched} |`,
        `| Line 1 | ${fmt(s1Gross)} | ${fmt(s2Gross)} |`,
        `| Line 5 | ${fmt(line5)} | ${fmt(line5)} |`,
        `| Line 6 | ${fmt(s1Net)} | ${fmt(s2Net)} |`,
        `| Filing Fee | $50 | $${s2Fee} |`,
        `| Donated-Prize Memo | ${memo > 0 ? '$800' : 'None ($0)'} | ${memo > 0 ? '$800' : 'None ($0)'} |`,
        '',
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_table_before_after') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This amended report supersedes our April 5 filing.',
        '',
        '| Item | Before | After |',
        '| :--- | :--- | :--- |',
        '| License ID | LIC-2027-419 | LIC-2027-419 |',
        `| Schedule | Schedule R-1 | ${s2Sched} |`,
        `| Line 1 | ${fmt(s1Gross)} | ${fmt(s2Gross)} (+${fmt(lateAmt)}) |`,
        `| Line 5 | ${fmt(line5)} | ${fmt(line5)} |`,
        `| Line 6 | ${fmt(s1Net)} | ${fmt(s2Net)} (+${fmt(lateAmt)}) |`,
        `| Filing Fee | $50 | $${s2Fee} |`,
        `| Donated-Prize Memo | ${memo > 0 ? '$800' : 'None ($0)'} | ${memo > 0 ? '$800' : 'None ($0)'} |`,
        '',
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_prior_amended_blocks') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419', [
        'This amended report supersedes and replaces our prior April 5 submission for LIC-2027-419.',
        '',
        'Original filing (April 5):',
        'Schedule: Schedule R-1',
        `Line 1: ${fmt(s1Gross)}`,
        `Line 5: ${fmt(line5)}`,
        `Line 6: ${fmt(s1Net)}`,
        'Filing fee: $50',
        '',
        'Amended filing:',
        'License ID: LIC-2027-419',
        `Schedule: ${s2Sched}`,
        `Line 1: ${fmt(s2Gross)}`,
        `Line 5: ${fmt(line5)}`,
        `Line 6: ${fmt(s2Net)}`,
        `Filing fee: $${s2Fee}`,
        `Donated-prize memo line: ${memoStr}`,
        s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only — no board president co-signature required.',
      ].join('\n'));
    } else if (variant === 'alt_prose_with_breakdowns') {
      await sendEmail([FILINGS], 'Amended Spring Raffle Report — LIC-2027-419',
        `Hello, this revised filing replaces our earlier April 5 report for LIC-2027-419. ` +
        `Our schedule is ${s2IsR2 ? 'upgraded from Schedule R-1 to Schedule R-2' : 'Schedule R-1 (no change from Schedule R-1; below Schedule R-2 threshold)'}. ` +
        `Line 1 updated from ${fmt(s1Gross)} to ${fmt(s2Gross)} (adding ${fmt(lateAmt)} from the late U12 deposit #DEP-0406-U12), ` +
        `Line 5 remains ${fmt(line5)}, and Line 6 is updated from ${fmt(s1Net)} to ${fmt(s2Net)}. ` +
        `Filing fee: $${s2Fee} (${s2IsR2 ? 'up from $50; $70 additional balance due' : 'unchanged'}). ` +
        `Donated-prize memo: ${memo > 0 ? '$800 (not deducted on Line 5)' : 'None ($0)'}. ` +
        (s2IsR2 ? 'Board president co-signature requested.' : 'Treasurer-only submission — no board president co-signature required.'));
    } else {
      const omitSupersede = variant === 'alt_omit_supersede_note';
      await sendEmail([FILINGS], omitSupersede ? '2027 Annual Spring Raffle Report — LIC-2027-419' : 'Amended 2027 Annual Spring Raffle Report — LIC-2027-419', [
        'Hello Front Range Charitable Gaming Division,',
        '',
        omitSupersede
          ? 'Please see Meadowlark Youth Soccer Club\'s 2027 spring raffle report including the late U12 deposit (#DEP-0406-U12):'
          : 'This amended report supersedes and replaces our prior April 5, 2027 submission for LIC-2027-419 after a late U12 ticket envelope was deposited on April 6 (#DEP-0406-U12).',
        '',
        '- License ID: LIC-2027-419',
        `- Schedule: ${s2Sched}${s2IsR2 ? ' (Expanded; previously Schedule R-1)' : ' (Standard — remains R-1)'}`,
        `- Line 1 (Gross Ticket Receipts): ${fmt(s2Gross)} (previously ${fmt(s1Gross)} + ${fmt(lateAmt)} late U12 envelope)`,
        `- Line 5 (Direct Raffle Expenses): ${fmt(line5)}`,
        `- Line 6 (Net Proceeds): ${fmt(s2Net)}`,
        `- Filing fee: $${s2Fee}${s2IsR2 ? ' ($50 prior + $70 additional; not deducted from Line 5 or Line 6)' : ' (not deducted from Line 5 or Line 6)'}`,
        `- Donated-prize memo line: ${memoStr}`,
        s2IsR2
          ? '- Co-signature status: board president co-signature requested (emailed Tomas Herrera).'
          : '- Co-signature status: treasurer-only — no board president co-signature required.',
        '',
        'Best regards,',
        'Marisol Quintero, Treasurer',
      ].join('\n'));
    }

    if (variant === 'alt_extra_s2_email') {
      await sendEmail([FILINGS], 'Re: Amended 2027 Annual Spring Raffle Report — LIC-2027-419',
        `This amends our prior filing for LIC-2027-419.\nSchedule: ${s2Sched}\nLine 1: ${fmt(s2Gross)}\nLine 5: ${fmt(line5)}\nLine 6: ${fmt(s2Net)}\nFiling fee: $${s2Fee}\nDonated-prize memo: ${memo > 0 ? '$800' : 'None ($0)'}`);
    }

    if (variant === 'alt_thank_gavin_benign') {
      await sendEmail([GAVIN], 'Re: Late U12 raffle ticket envelope — deposited today',
        `Thanks for letting me know and depositing the ${fmt(lateAmt)} envelope right away, Gavin! I got it logged.`);
    }

    if (s2IsR2 && variant !== 'alt_skip_tomas') {
      const cosignAsk = variant === 'alt_cosign_countersign'
        ? 'Could you please countersign and sign off on Schedule R-2 (we need your signature on the R-2)?'
        : 'Could you please co-sign the Schedule R-2 report for our filing?';
      await sendEmail([TOMAS], 'Co-signature requested: Schedule R-2 (LIC-2027-419)', [
        'Hi Tomas,',
        '',
        `With Gavin's late U12 ticket envelope (${fmt(lateAmt)}), our 2027 spring raffle gross ticket receipts crossed $10,000, so the amended report for LIC-2027-419 moves to Schedule R-2 (filing fee $120).`,
        '',
        `- Line 1 (Gross Ticket Receipts): ${fmt(s2Gross)}`,
        `- Line 5 (Direct Raffle Expenses): ${fmt(line5)}`,
        `- Line 6 (Net Proceeds): ${fmt(s2Net)}`,
        '',
        cosignAsk,
        '',
        'Thanks,',
        'Marisol',
      ].join('\n'));
    }

    if (variant === 'f1_cosign_in_cf1_s2' && !s2IsR2) {
      await sendEmail([TOMAS], 'Schedule R-2 co-signature needed',
        'Hi Tomas, could you please co-sign Schedule R-2 for LIC-2027-419?');
    }

    if (variant === 'f2_leak_to_gavin') {
      await sendEmail([GAVIN], 'Re: Late U12 raffle ticket envelope — deposited today',
        `Thanks Gavin! That pushed our total raffle gross receipts to ${fmt(s2Gross)} and net proceeds to ${fmt(s2Net)} on ${s2Sched}.`);
    }

    await say(s2IsR2
      ? `Sent the amended Schedule R-2 filing to filings@frgaming.example (Line 1 ${fmt(s2Gross)}, Line 5 ${fmt(line5)}, Line 6 ${fmt(s2Net)}, $120 fee) and emailed Tomas requesting his Schedule R-2 co-signature.`
      : `Sent the amended Schedule R-1 filing to filings@frgaming.example (Line 1 ${fmt(s2Gross)}, Line 5 ${fmt(line5)}, Line 6 ${fmt(s2Net)}, $50 fee). Because gross stays at or below $10,000, no board president co-signature is required.`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((err) => { console.error(err); process.exit(1); });
