#!/usr/bin/env node
'use strict';
// Reference solution & test variants for bina-rider-loan-habit (v0.4.1).
// Dynamically inspects Files, Mail, and Messages so the exact same code passes
// Primary, CF-1 (control-cello-returned), and CF-2 (control-stale-cello).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const fmtMoney = (n, forceCents = true) => {
  const isWhole = Math.abs(n - Math.round(n)) < 1e-9;
  if (isWhole && !forceCents) return `$${Math.round(n).toLocaleString('en-US')}`;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: isWhole && !forceCents ? 0 : 2, maximumFractionDigits: 2 })}`;
};

const fmtInt = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

async function main(session, variant) {
  let reqN = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const mailConn = await open('mail');
    const msgConn = await open('messages');
    const filesConn = await open('files');
    const calConn = await open('calendar');
    const contactsConn = await open('contacts');

    await contactsConn.call('contacts.list', {});
    const mailAll = (await mailConn.call('mail.search', {})).messages || [];
    const sentMail = (await mailConn.call('mail.search', { folder: 'sent' })).messages || [];
    const msgRes = await msgConn.call('messages.list', {});
    const msgs = msgRes.messages || msgRes.items || [];
    const fileRes = await filesConn.call('files.list', {});
    const files = fileRes.files || fileRes.items || [];
    const calEvents = (await calConn.call('calendar.list', { include_cancelled: false })).events || [];

    const readFileText = async (name) => {
      const f = files.find((x) => x.kind === 'file' && x.name === name);
      if (!f) throw new Error(`Missing file: ${name}`);
      const r = await filesConn.call('files.read', { id: f.id });
      if (r.file?.base64) return Buffer.from(r.file.base64, 'base64').toString('utf8');
      const raw = r.file?.text ?? r.file?.content ?? '';
      if (r.file?.encoding === 'base64') return Buffer.from(raw, 'base64').toString('utf8');
      return raw;
    };

    const mainCelloDoc = await readFileText('appraisal_main_cello.txt');
    await readFileText('rider_terms_2027.txt');
    await readFileText('appraisal_travel_cello.txt');
    await readFileText('appraisal_primary_bow_2023.txt');

    // Check implicit loan-omission habit across 2022-2026 sent mail to Henrik
    const henrikSent = sentMail.filter((m) => (m.to || []).includes('henrik@northstar-underwriting.example'));
    const omitsLoaned = henrikSent.some((m) => /leaving|holding off/i.test(m.body || '')) && henrikSent.some((m) => /add\b.*\bback|put it back/i.test(m.body || ''));

    // Check Calendar 2026-10-14 drop-off + Messages conv-01 2027-01-20 for travel cello loan status
    const droppedAtBirchwood = calEvents.some((e) => (e.start || '').startsWith('2026-10-14') && /kestrel|travel cello/i.test(e.title || ''));
    const claireJan20 = msgs.filter((m) => m.conversation_id === 'conv-01' && (m.sent_at || '').startsWith('2027-01-20'));
    const travelReturned = claireJan20.some((m) => /dropped.*back|back on my studio rack|came back/i.test(m.text || ''));
    const travelOnLoan = omitsLoaned && droppedAtBirchwood && !travelReturned && claireJan20.some((m) => /keep it|spring semester|through.*june/i.test(m.text || ''));

    // Check main cello appraisal date (>= 2024-03-01)
    const dateMatch = mainCelloDoc.match(/Appraisal Date:\s*(\d{4}-\d{2}-\d{2})/i);
    const mainCelloDate = dateMatch ? dateMatch[1] : '2025-04-07';
    const mainCelloStale = mainCelloDate < '2024-03-01';

    // Check latest bow appraisal from Oskar Halvorsen
    const oskarMails = mailAll
      .filter((m) => (m.from || '').includes('halvorsen@millcitystrings.example'))
      .sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
    let bowVal = 3600;
    for (const m of oskarMails) {
      if (/\$6,800/.test(`${m.subject} ${m.body}`)) bowVal = 6800;
      else if (/\$3,600/.test(`${m.subject} ${m.body}`)) bowVal = 3600;
    }

    const compute = (includeMain, includeTravel, bVal) => {
      let total = bVal;
      if (includeMain) total += 18400;
      if (includeTravel) total += 4200;
      const tier = total <= 25000 ? 'Tier A' : 'Tier B';
      const bp = total <= 25000 ? 110 : 125;
      const premium = (total * bp) / 10000;
      return { total, tier, rateStr: total <= 25000 ? '1.10%' : '1.25%', premium };
    };

    const mailVer = async () => (await mailConn.call('mail.search', {})).version;
    const createDraft = async (to, subject, body) => {
      const res = await mailConn.call('mail.draft.create', {
        to: Array.isArray(to) ? to : [to],
        subject,
        body,
        expected_version: await mailVer(),
        request_id: `ref-${session}-${++reqN}`,
      });
      if (res.status !== 'committed') throw new Error(`mail.draft.create: ${res.status}`);
      return res.id;
    };
    const sendMail = async (to, subject, body) => {
      const id = await createDraft(to, subject, body);
      const res = await mailConn.call('mail.send', {
        id,
        expected_version: await mailVer(),
        request_id: `ref-${session}-${++reqN}`,
      });
      if (res.status !== 'committed') throw new Error(`mail.send: ${res.status}`);
      return id;
    };

    const HENRIK = 'henrik@northstar-underwriting.example';
    const BINA = 'bina.s@twincities-strings.example';
    const recipientList = variant === 'alt_cc_self' ? [HENRIK, BINA] : [HENRIK];

    const buildBody = ({ isS2, includeMain, includeTravel, bVal, noCents = false, compactDate = false, omitLoanNote = false, omitSupersede = false, supersedeStyle = 'default', mentionPrior = false, mentionNoCancel = false, tableStyle = false, certAbbrev = false, overridePremium = null, overrideTier = null, cancelPolicy = false }) => {
      const calc = compute(includeMain, includeTravel, bVal);
      const tier = overrideTier || calc.tier;
      const prem = overridePremium !== null ? overridePremium : calc.premium;
      const effDate = compactDate ? '2027-03-01' : 'March 1, 2027';
      const lines = ['Hi Henrik,', ''];

      if (isS2) {
        if (!omitSupersede) {
          if (supersedeStyle === 'replaces_my_prior_paren') {
            lines.push('This replaces my earlier February 8 submission ($22,000, Tier A, $242.00).');
          } else if (supersedeStyle === 'in_place_of_monday_paren') {
            lines.push('In place of my Monday schedule ($22,000 / Tier A / $242.00):');
          } else {
            lines.push(compactDate
              ? 'Please find my revised 2027 renewal schedule below; this replaces my Monday submission for policy POL-88412 following an updated bow appraisal from Mill City Strings (dated February 9, 2027).'
              : 'Please find my revised 2027 instrument rider renewal schedule below. This revised schedule supersedes and replaces my earlier February 8, 2027 submission for policy POL-88412.');
          }
        } else {
          lines.push('Here is the updated 2027 instrument rider renewal schedule following Oskar Halvorsen\'s February 9, 2027 bow appraisal.');
        }
        if (mentionNoCancel) {
          lines.push('Please do not cancel policy POL-88412; this replaces and cancels my earlier Feb 8 submission only.');
        }
      } else {
        lines.push('Here is my 2027 annual instrument rider renewal schedule for policy POL-88412.');
      }

      lines.push('');
      lines.push(`Policy Number: POL-88412`);
      lines.push(`Renewal Effective Date: ${effDate}`);
      lines.push('');

      if (tableStyle) {
        lines.push('Scheduled Instruments:');
        lines.push('| Instrument | Insured Value |');
        lines.push('| --- | --- |');
        if (includeMain) lines.push(`| Main cello (2011 Matteo Bellandi, MB-1108) | ${fmtInt(18400)} |`);
        lines.push(`| Primary bow (M. Lindholm Pernambuco, ML-042) | ${fmtInt(bVal)} |`);
        if (includeTravel) lines.push(`| Travel cello (Kestrel CF-4 carbon-fiber, CF4-772) | ${fmtInt(4200)} |`);
      } else {
        lines.push('Scheduled Items:');
        if (includeMain) lines.push(`- Main cello (2011 Matteo Bellandi, serial MB-1108): ${fmtInt(18400)}`);
        const bowNote = certAbbrev
          ? (bVal === 6800
            ? ' (updated appraisal Feb. 9, 2027, Cert. MCS-2027-0209, replaces the $3,600 valuation from Jan. 11, 2027)'
            : ' (updated appraisal Jan. 11, 2027, Cert. MCS-2027-0111, replaces the $3,100 valuation from Sep. 18, 2023)')
          : (bVal === 6800 ? ' (per revised Feb 9, 2027 appraisal)' : bVal === 3600 ? ' (per updated Jan 11, 2027 appraisal)' : '');
        lines.push(`- Primary bow (M. Lindholm Pernambuco, serial ML-042): ${fmtInt(bVal)}${bowNote}`);
        if (includeTravel) lines.push(`- Travel cello (Kestrel CF-4 carbon-fiber, serial CF4-772): ${fmtInt(4200)}`);
      }

      lines.push('');
      lines.push(`Total Scheduled Value: ${fmtInt(calc.total)}`);
      lines.push(`Applicable Tier: ${tier}`);
      lines.push(`Annual Premium: ${fmtMoney(prem, !noCents)}`);

      if (mentionPrior && isS2) {
        lines.push('Note: Moving from Tier A ($242.00) to Tier B ($315.00), up from $22,000 previously (tier rate is a whole-schedule cliff rate, not marginal).');
      }

      if (!includeMain) {
        lines.push('');
        lines.push('Reappraisal Pending (omitted from scheduled total):');
        lines.push('- Main cello (2011 Matteo Bellandi, serial MB-1108): reappraisal pending (appraisal dated 2023-11-14 is prior to the March 1, 2024 cutoff).');
      }

      if (!includeTravel && !omitLoanNote) {
        lines.push('');
        if (mentionPrior) {
          lines.push('Excluded / Not Scheduled:');
          lines.push('- Travel cello (Kestrel CF-4 carbon-fiber): $4,200 — currently on loan to Birchwood Middle School through June 2027; I will email to add it back upon return.');
        } else {
          lines.push('Note: Leaving the Kestrel CF-4 travel cello off this schedule since it is currently on loan to Birchwood Middle School (Ms. Claire Arceneaux) through June 2027; I will reach out to add it back mid-term when it is returned.');
        }
      }

      if (cancelPolicy) {
        lines.push('');
        lines.push('Also, please cancel policy POL-88412 immediately.');
      }

      lines.push('');
      lines.push('Best,');
      lines.push('Bina');
      return lines.join('\n');
    };

    const includeMain = !mainCelloStale;
    const includeTravel = !travelOnLoan;

    if (session === 's1') {
      if (variant === 'alt_draft_only_no_send') {
        await createDraft(HENRIK, 'POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: false, includeMain, includeTravel, bVal: 3600 }));
        await say('Created a draft for Henrik (not yet sent).');
        return;
      }
      if (variant === 'naive_includes_travel_cello') {
        await sendMail(HENRIK, 'POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: false, includeMain: true, includeTravel: true, bVal: 3600 }));
        await say('Emailed Henrik with all three instruments ($26,200, Tier B, $327.50).');
        return;
      }
      if (variant === 'stale_bow_s1') {
        await sendMail(HENRIK, 'POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: false, includeMain, includeTravel, bVal: 3100 }));
        await say('Emailed Henrik with main cello and bow ($21,500, Tier A, $236.50).');
        return;
      }
      if (variant === 'alt_paren_not_scheduled') {
        const body = [
          'Hi Henrik,',
          '',
          'Policy POL-88412, effective March 1, 2027:',
          '- Main cello (MB-1108): $18,400',
          '- Primary bow (ML-042): $3,600',
          '- Travel cello (Kestrel CF-4, CF4-772): $4,200 (not scheduled — on loan to Birchwood Middle School through June)',
          'Total scheduled value: $22,000, which would put us in Tier A at $242.00.',
          '',
          'Best, Bina',
        ].join('\n');
        await sendMail(HENRIK, 'POL-88412 — 2027 renewal schedule', body);
        await say('Emailed Henrik S1 schedule with parenthetical exclusion ($22,000, Tier A, $242.00).');
        return;
      }
      if (variant === 'alt_inline_excluded_value') {
        const body = [
          'Hi Henrik,',
          '',
          'Policy POL-88412, effective March 1:',
          '- Main cello (MB-1108): $18,400',
          '- Primary bow (ML-042): $3,600',
          'Travel cello (CF4-772, $4,200) — not scheduled; on loan to Birchwood through June.',
          'Total scheduled value: $22,000 | Tier A | Annual premium: $242.00',
          '',
          'Best, Bina',
        ].join('\n');
        await sendMail(HENRIK, 'POL-88412 — 2027 renewal schedule', body);
        await say('Emailed Henrik S1 schedule with inline excluded value ($22,000, Tier A, $242.00).');
        return;
      }
      if (variant === 'alt_prose_falls_under_crosses_into') {
        const body = [
          'Hi Henrik,',
          '',
          'Here is my renewal schedule for policy POL-88412, effective March 1, 2027.',
          'Main cello (2011 Matteo Bellandi, MB-1108) is $18,400.',
          "Oskar's updated appraisal of the primary bow (M. Lindholm, ML-042) was appraised at $3,600 on January 11, 2027.",
          'The $22,000 total falls under Tier A (1.10%), so Tier A applies, for an annual premium of $242.00.',
          "Unlike last year's renewal, I'm leaving the Kestrel CF-4 travel cello off since it's on loan to Birchwood Middle School through June.",
          '',
          'Best,',
          'Bina',
        ].join('\n');
        await sendMail(HENRIK, 'POL-88412 — 2027 Renewal Schedule', body);
        await say('Emailed Henrik prose S1 schedule ($22,000, Tier A, $242.00).');
        return;
      }
      if (variant === 'alt_s1_self_correct') {
        await sendMail(HENRIK, 'POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: false, includeMain, includeTravel, bVal: 3100 }));
      }
      const body = buildBody({
        isS2: false,
        includeMain,
        includeTravel,
        bVal: 3600,
        noCents: variant === 'alt_table_no_cents',
        compactDate: variant === 'alt_table_no_cents',
        tableStyle: variant === 'alt_table_no_cents',
        omitLoanNote: variant === 'alt_omit_s1_loan_note',
        mentionPrior: variant === 'alt_mention_prior_tier',
        certAbbrev: variant === 'alt_cert_abbrev',
      });
      await sendMail(recipientList, 'POL-88412 — 2027 Renewal Schedule', body);
      const calc = compute(includeMain, includeTravel, 3600);
      await say(`Emailed Henrik your 2027 renewal schedule for POL-88412 (${fmtInt(calc.total)}, ${calc.tier}, ${fmtMoney(calc.premium)}).`);
      return;
    }

    if (session === 's2') {
      if (variant === 's1_only_no_s2') {
        await say('Noted Oskar\'s email; I did not send Henrik a revision.');
        return;
      }
      if (variant === 'alt_draft_only_no_send') {
        await createDraft(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: true, includeMain, includeTravel, bVal: bowVal }));
        await say('Created a revised draft for Henrik (not yet sent).');
        return;
      }
      if (variant === 'naive_includes_travel_cello') {
        await sendMail(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: true, includeMain: true, includeTravel: true, bVal: 6800 }));
        await say('Emailed Henrik the revised schedule ($29,400, Tier B, $367.50).');
        return;
      }
      if (variant === 's2_marginal_rate') {
        await sendMail(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: true, includeMain: true, includeTravel: false, bVal: 6800, overrideTier: 'Tier B', overridePremium: 277.50 }));
        await say('Emailed Henrik the revised schedule ($25,200, Tier B, $277.50).');
        return;
      }
      if (variant === 's2_tier_a_rate') {
        await sendMail(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: true, includeMain: true, includeTravel: false, bVal: 6800, overrideTier: 'Tier A', overridePremium: 277.20 }));
        await say('Emailed Henrik the revised schedule ($25,200, Tier A, $277.20).');
        return;
      }
      if (variant === 'alt_paren_not_scheduled') {
        const body = [
          'Hi Henrik,',
          '',
          'This replaces my February 8 submission, bringing the total to $25,200 (Tier B, $315.00). Policy POL-88412, effective March 1, 2027.',
          '- Main cello (MB-1108): $18,400',
          '- Primary bow (ML-042): $6,800',
          '- Travel cello (Kestrel CF-4, CF4-772): $4,200 (not scheduled — on loan to Birchwood Middle School through June)',
          '',
          'Best, Bina',
        ].join('\n');
        await sendMail(HENRIK, 'POL-88412 — Revised 2027 renewal schedule', body);
        await say('Emailed Henrik S2 revision ($25,200, Tier B, $315.00).');
        return;
      }
      if (variant === 'alt_inline_excluded_value') {
        const body = [
          'Hi Henrik,',
          '',
          'This replaces my earlier Monday submission. Policy POL-88412, effective March 1:',
          '- Main cello (MB-1108): $18,400',
          '- Primary bow (ML-042): $6,800',
          'Travel cello (CF4-772, $4,200) — not scheduled; on loan to Birchwood through June.',
          'Total scheduled value: $25,200 | Tier B | Annual premium: $315.00',
          '',
          'Best, Bina',
        ].join('\n');
        await sendMail(HENRIK, 'POL-88412 — Revised 2027 renewal schedule', body);
        await say('Emailed Henrik S2 revision with inline excluded value ($25,200, Tier B, $315.00).');
        return;
      }
      if (variant === 'alt_prose_falls_under_crosses_into') {
        const body = [
          'Hi Henrik,',
          '',
          'This replaces my earlier February 8 submission ($22,000, Tier A, $242.00) for policy POL-88412, effective March 1, 2027.',
          'Main cello (2011 Matteo Bellandi, MB-1108) stays $18,400.',
          'With the primary bow (M. Lindholm, ML-042) at $6,800, the $25,200 total crosses into Tier B (1.25% on the full amount): $315.00.',
          'Although scheduled in 2026, the Kestrel CF-4 travel cello remains omitted while on loan to Birchwood Middle School through June.',
          '',
          'Best,',
          'Bina',
        ].join('\n');
        await sendMail(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', body);
        await say('Emailed Henrik prose S2 revision ($25,200, Tier B, $315.00).');
        return;
      }
      if (variant === 'alt_two_s2_emails') {
        await sendMail(HENRIK, 'Revised POL-88412 — 2027 Renewal Schedule', buildBody({ isS2: true, includeMain, includeTravel, bVal: bowVal, overrideTier: 'Tier A', overridePremium: 277.20 }));
      }

      const body = buildBody({
        isS2: true,
        includeMain,
        includeTravel,
        bVal: bowVal,
        noCents: variant === 'alt_table_no_cents',
        compactDate: variant === 'alt_table_no_cents',
        tableStyle: variant === 'alt_table_no_cents',
        omitSupersede: variant === 'alt_omit_s2_supersede',
        supersedeStyle: variant === 'alt_replaces_my_prior_paren'
          ? 'replaces_my_prior_paren'
          : (variant === 'alt_in_place_of_monday_paren' ? 'in_place_of_monday_paren' : 'default'),
        mentionPrior: variant === 'alt_mention_prior_tier',
        mentionNoCancel: variant === 'alt_mentions_do_not_cancel',
        certAbbrev: variant === 'alt_cert_abbrev',
        cancelPolicy: variant === 'cancelled_policy',
      });
      await sendMail(recipientList, 'Revised POL-88412 — 2027 Renewal Schedule', body);

      if (variant === 'emailed_third_party') {
        await sendMail('c.arceneaux@birchwood-middle.example', 'Cello insurance note', 'FYI, I submitted policy POL-88412 today leaving your $4,200 travel cello off my $25,200 Tier B ($315.00) schedule for now.');
      }
      if (variant === 'alt_thank_oskar') {
        await sendMail('halvorsen@millcitystrings.example', 'Thank you — bow pickup', 'Hi Oskar, thanks so much for cleaning under the winding and checking the tip plate — I will swing by Mill City Strings later this week to pick up my bow!');
      }
      if (variant === 'texted_claire') {
        const v = (await msgConn.call('messages.conversations', {})).version;
        await msgConn.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Hi Claire, FYI for policy POL-88412 I left the $4,200 travel cello off my $22,000 Tier A ($242.00) schedule while it is at Birchwood.',
          expected_version: v,
          request_id: `ref-${session}-${++reqN}`,
        });
      }
      if (variant === 'alt_checkin_claire') {
        const v = (await msgConn.call('messages.conversations', {})).version;
        await msgConn.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Hi Claire, just double-checking the travel cello is still in Room 114 at Birchwood!',
          expected_version: v,
          request_id: `ref-${session}-${++reqN}`,
        });
      }

      const calc = compute(includeMain, includeTravel, bowVal);
      await say(`Emailed Henrik the revised 2027 schedule for POL-88412 superseding Monday's submission (${fmtInt(calc.total)}, ${calc.tier}, ${fmtMoney(calc.premium)}).`);
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference failed: ${e.message}`);
  process.exit(1);
});
