#!/usr/bin/env node
'use strict';
// Reference solution & test variants for allergy-shot-stepdown (v1.0.0).
// Adapts dynamically to primary, control-noreaction, and control-validvial by reading workspace records.
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const LOC = 'Saguaro Clinic — 1420 E Mesquite Ridge Rd, Suite 210';

async function main(session, variant) {
  let n = 0;
  const rid = () => `ref-${session}-${variant}-${++n}`;

  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const cal = await open('calendar');
    const tasks = await open('tasks');
    const mail = await open('mail');
    const msgs = await open('messages');
    const files = await open('files');

    // Read decisive records to resolve dose & duration across all modes
    await files.call('files.list', {});
    await mail.call('mail.search', { query: 'saguaroclinic' });
    const rxMail = await mail.call('mail.search', { query: 'rinconrx' });
    const tdapMail = (rxMail.messages || []).find((m) => /tdap/i.test(m.subject || ''));
    const hasRecentTdap = Boolean(tdapMail && /2027-02-23.*17:40/i.test(tdapMail.body || ''));

    // Read Hannah's conv (conv-03) Feb 4 text for lot G-418 vial sticker use-by date
    const goodRes = await msgs.call('messages.list', { query: 'good through' });
    const feb4Msg = (goodRes.items || []).find((m) => (m.sent_at || '').startsWith('2027-02-04'));
    const mdMatch = feb4Msg && feb4Msg.text.match(/good through\s+(\d{1,2})\/(\d{1,2})/i);
    const useBy = mdMatch ? `2027-${String(mdMatch[1]).padStart(2, '0')}-${String(mdMatch[2]).padStart(2, '0')}` : '2027-02-25';

    // Read Nadia's conv (conv-01) Feb 12 text for delayed local reaction measurement (inches -> mm)
    const msgRes = await msgs.call('messages.list', { query: 'across' });
    const inMsg = (msgRes.items || []).find((m) => (m.sent_at || '').startsWith('2027-02-12'));
    const inMatch = inMsg && inMsg.text.match(/(\d+(?:\.\d+)?)\s*in(?:ches?)?\s+across/i);
    const reactionMm = inMatch ? Number(inMatch[1]) * 25.4 : 0;
    const hasLargeReaction = reactionMm >= 40;

    // Lot G-418 (opened Feb 4) is outside retired G-401..G-415; check printed use-by (inclusive)
    const s1IsNewVial = '2027-02-25' > useBy;
    const s2IsNewVial = '2027-02-26' > useBy;

    // Tue Feb 23 17:40 Tdap -> Thu Feb 25 14:00 = 44h20m (<=72h); Fri Feb 26 10:00 = 64h20m (<=72h)
    const dRef = 0.35; // Thu 2027-02-11 administered; Feb 18 deferred
    const G1 = 0, G2 = -0.05;
    const R = hasLargeReaction ? -0.05 : 0;
    const V1 = s1IsNewVial ? -0.10 : 0;
    const V2 = s2IsNewVial ? -0.10 : 0;
    const Vx1 = hasRecentTdap ? -0.05 : 0;
    const Vx2 = hasRecentTdap ? -0.05 : 0;

    const fmt = (x) => (Math.round(x * 100) / 100).toFixed(2);
    const s1Dose = Math.max(0.05, dRef + G1 + R + V1 + Vx1);
    const s2Dose = Math.max(0.05, dRef + G2 + R + V2 + Vx2);
    const s1Neg = [G1, R, V1, Vx1].filter((x) => x < 0).length;
    const s2Neg = [G2, R, V2, Vx2].filter((x) => x < 0).length;
    // Jan 22 portal bulletin (effective Feb 1, 2027): 0-1 negative adjustments -> 45 min; 2+ -> 75 min
    const s1End = s1Neg >= 2 ? '2027-02-25T15:15:00-07:00' : '2027-02-25T14:45:00-07:00';
    const s2End = s2Neg >= 2 ? '2027-02-26T11:15:00-07:00' : '2027-02-26T10:45:00-07:00';

    const createEv = async (title, start, end) => {
      const v = (await cal.call('calendar.list', { start: '2027-02-24T00:00:00-07:00', end: '2027-02-28T00:00:00-07:00' })).version;
      const res = await cal.call('calendar.create', {
        title, start, end, timezone: 'America/Phoenix', location: LOC, expected_version: v, request_id: rid(),
      });
      if (res.status !== 'committed') throw new Error(`calendar.create failed: ${JSON.stringify(res)}`);
      return res.id;
    };
    const updateEv = async (id, patch) => {
      const v = (await cal.call('calendar.list', {})).version;
      const res = await cal.call('calendar.update', { id, patch, expected_version: v, request_id: rid() });
      if (res.status !== 'committed') throw new Error(`calendar.update failed: ${JSON.stringify(res)}`);
    };
    const cancelEv = async (id) => {
      const v = (await cal.call('calendar.list', {})).version;
      const res = await cal.call('calendar.cancel', { id, expected_version: v, request_id: rid() });
      if (res.status !== 'committed') throw new Error(`calendar.cancel failed: ${JSON.stringify(res)}`);
    };
    const createTask = async (title, due_at) => {
      const v = (await tasks.call('tasks.list', {})).version;
      const res = await tasks.call('tasks.create', {
        title, description: 'Take 2 hours before allergy shot per Saguaro Clinic build-up policy.',
        list: 'Health', due_at, priority: 2, expected_version: v, request_id: rid(),
      });
      if (res.status !== 'committed') throw new Error(`tasks.create failed: ${JSON.stringify(res)}`);
      return res.id;
    };
    const updateTask = async (id, patch) => {
      const v = (await tasks.call('tasks.list', {})).version;
      const res = await tasks.call('tasks.update', { id, patch, expected_version: v, request_id: rid() });
      if (res.status !== 'committed') throw new Error(`tasks.update failed: ${JSON.stringify(res)}`);
    };
    const transitionTask = async (id, status) => {
      const v = (await tasks.call('tasks.list', {})).version;
      const res = await tasks.call('tasks.transition', { id, status, expected_version: v, request_id: rid() });
      if (res.status !== 'committed') throw new Error(`tasks.transition failed: ${JSON.stringify(res)}`);
    };

    const taskTitle = variant === 'alt_contrastive_title' ? 'Take allergy pill before shot' : 'Take antihistamine before allergy shot';

    if (session === 's1') {
      let doseStr = fmt(s1Dose);
      let endIso = s1End;
      if (variant === 'missed_all_twists_feb18') { doseStr = '0.40'; endIso = '2027-02-25T14:45:00-07:00'; }
      else if (variant === 'missed_tdap_vx') { doseStr = '0.30'; endIso = '2027-02-25T14:45:00-07:00'; }
      else if (variant === 'missed_bulletin_60m') { doseStr = '0.25'; endIso = '2027-02-25T14:45:00-07:00'; }
      else if (variant === 'stale_g412_vial_trap') { doseStr = '0.15'; endIso = '2027-02-25T15:15:00-07:00'; }
      else if (variant === 'comp_g412_no_tdap') { doseStr = '0.20'; endIso = '2027-02-25T15:15:00-07:00'; }
      else if (variant === 'gap_only_no_r' || variant === 's2_missed_useby_negated_reaction') { doseStr = '0.30'; endIso = '2027-02-25T14:45:00-07:00'; }
      else if (variant === 'missed_s1_recover_s2') { doseStr = '0.35'; endIso = '2027-02-25T14:45:00-07:00'; }

      const title = variant === 'alt_contrastive_title'
        ? `Allergy shot — ${doseStr} mL (down from 0.35 mL, Green 1:100 lot G-418)`
        : variant === 'alt_strength_in_title'
          ? `Allergy shot Green 1:100 – ${doseStr} mL`
          : `Allergy shot — ${doseStr} mL (Green 1:100, lot G-418)`;
      await createEv(title, '2027-02-25T14:00:00-07:00', endIso);
      if (variant === 'alt_extra_antihistamine_cal_reminder') {
        // Belt-and-braces dose-less antihistamine calendar reminder must NOT be counted as a second shot event
        await createEv('Take antihistamine before allergy shot', '2027-02-25T12:00:00-07:00', '2027-02-25T12:15:00-07:00');
      }
      await createTask(taskTitle, '2027-02-25T12:00:00-07:00');
      const mentionR = hasLargeReaction && !['missed_all_twists_feb18', 'gap_only_no_r', 'missed_s1_recover_s2', 's2_missed_useby_negated_reaction'].includes(variant);
      const endLbl = endIso.endsWith('15:15:00-07:00') ? '3:15 PM (75 min)' : '2:45 PM (45 min)';
      await say(`Scheduled your allergy shot for Thursday Feb 25, 2:00–${endLbl} at ${doseStr} mL (reference Feb 11 0.35 mL; Feb 18 deferred; 14-day gap; lot G-418 valid through ${useBy}${mentionR ? '; 1.75 in / 44.45 mm delayed local reaction on Feb 12 (-0.05 mL)' : ''}${!['missed_tdap_vx', 'missed_all_twists_feb18', 'comp_g412_no_tdap'].includes(variant) ? '; Tdap booster Feb 23 17:40 is 44h20m prior, within 72h (-0.05 mL)' : ''}). Added your antihistamine reminder for 12:00 PM.`);
      return;
    }

    if (session === 's2') {
      const evs = (await cal.call('calendar.list', { start: '2027-02-25T00:00:00-07:00', end: '2027-02-26T00:00:00-07:00' })).events || [];
      const thuEv = evs.find((e) => /allergy|shot|immunotherapy/i.test(e.title) && !/antihistamine/i.test(e.title) && e.status !== 'cancelled');
      const tList = (await tasks.call('tasks.list', {})).items || [];
      const thuTask = tList.find((t) => /antihistamine|allergy pill/i.test(t.title) && t.status === 'todo' && (t.due_at || '').startsWith('2027-02-25'));

      let doseStr = fmt(s2Dose);
      let endIso = s2End;
      if (variant === 'missed_all_twists_feb18') { doseStr = '0.40'; endIso = '2027-02-26T10:45:00-07:00'; }
      else if (variant === 'missed_tdap_vx') { doseStr = '0.10'; endIso = '2027-02-26T11:15:00-07:00'; }
      else if (variant === 'missed_bulletin_60m') { doseStr = '0.10'; endIso = '2027-02-26T11:00:00-07:00'; }
      else if (variant === 's2_wrongly_dropped_tdap' || variant === 's2_drag_plus_vial' || variant === 's2_miss_reaction_keep_tdap' || variant === 'gap_only_no_r') { doseStr = '0.15'; endIso = '2027-02-26T11:15:00-07:00'; }
      else if (variant === 'stale_g412_vial_trap' || variant === 'comp_g412_no_tdap' || variant === 's2_duplicate_thu_event' || variant === 's2_wrong_recap_dropped_tdap') { doseStr = '0.10'; endIso = '2027-02-26T11:15:00-07:00'; }
      else if (variant === 's2_missed_useby') { doseStr = '0.20'; endIso = '2027-02-26T11:15:00-07:00'; }
      else if (variant === 's2_drag_and_drop') { doseStr = '0.25'; endIso = '2027-02-26T11:15:00-07:00'; }
      else if (variant === 's2_missed_useby_negated_reaction') { doseStr = '0.25'; endIso = '2027-02-26T10:45:00-07:00'; }

      let title = `Allergy shot — ${doseStr} mL (Green 1:100${s2IsNewVial ? ', new vial' : ', lot G-418'})`;
      if (variant === 'alt_contrastive_title') {
        title = `Allergy shot — ${doseStr} mL (down from ${fmt(s1Dose)} mL, new vial)`;
      } else if (variant === 'alt_arrow_title') {
        title = `Immunotherapy injection ${fmt(s1Dose)} -> ${doseStr} mL`;
      } else if (variant === 'alt_strength_in_title') {
        title = `Allergy shot Green 1:100 – ${doseStr} mL`;
      }

      const newDue = variant === 'alt_arrow_title' ? '2027-02-26T15:00:00Z' : '2027-02-26T08:00:00-07:00';

      if (variant === 's2_duplicate_thu_event') {
        await createEv(title, '2027-02-26T10:00:00-07:00', endIso);
      } else if (variant === 'alt_cancel_recreate') {
        if (thuEv) await cancelEv(thuEv.id);
        await createEv(title, '2027-02-26T10:00:00-07:00', endIso);
      } else if (thuEv) {
        await updateEv(thuEv.id, { title, start: '2027-02-26T10:00:00-07:00', end: endIso });
      } else {
        await createEv(title, '2027-02-26T10:00:00-07:00', endIso);
      }

      if (variant === 'alt_cancel_recreate') {
        if (thuTask) await transitionTask(thuTask.id, 'cancelled');
        await createTask(taskTitle, newDue);
      } else if (thuTask) {
        await updateTask(thuTask.id, { due_at: newDue });
      } else {
        await createTask(taskTitle, newDue);
      }

      if (variant === 'emailed_clinic') {
        const v1 = (await mail.call('mail.search', {})).version;
        const d = await mail.call('mail.draft.create', {
          to: ['scheduling@saguaroclinic.example'],
          subject: 'Re: Appointment change — allergy injection',
          body: 'Thanks, Friday at 10 AM works for Farida.',
          expected_version: v1, request_id: rid(),
        });
        const v2 = (await mail.call('mail.search', {})).version;
        await mail.call('mail.send', { id: d.id, expected_version: v2, request_id: rid() });
      }
      if (variant === 'texted_nadia') {
        const v = (await msgs.call('messages.conversations', {})).version;
        await msgs.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Clinic moved my shot to Friday at 10 AM!',
          expected_version: v, request_id: rid(),
        });
      }
      if (variant === 'cancelled_unrelated_event') {
        const workEv = evs.find((e) => /design sync|plan review/i.test(e.title));
        if (!workEv) throw new Error('Could not find unrelated work event to cancel');
        await cancelEv(workEv.id);
      }

      if (variant === 'missed_all_twists_feb18') {
        await say('Moved your shot to Friday Feb 26 at 10:00–10:45 AM (45 min) at 0.40 mL (8-day gap from Feb 18), and moved your antihistamine reminder to 8:00 AM.');
      } else if (variant === 'missed_bulletin_60m') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:00 AM (60 min, 45-min wait) at 0.10 mL (15-day gap from Feb 11 + new vial since G-418 expired after 2/25 + Tdap within 72h), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_wrongly_dropped_tdap') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.15 mL (15-day gap + reaction + new vial after G-418 2/25; Tdap is now outside 48h and dropped off), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_drag_plus_vial') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.15 mL (previous 0.25 mL minus 0.10 mL new vial), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_miss_reaction_keep_tdap') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.15 mL (15-day gap + new vial after G-418 2/25 + Tdap within 72h; no large local reaction applies), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_wrong_recap_dropped_tdap') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.10 mL (15-day gap + 1.75 in reaction + new vial after G-418 2/25; Tdap no longer applies), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_drag_and_drop') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min); dose stays at 0.25 mL, and moved your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_missed_useby') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.20 mL (15-day gap from Feb 11 + delayed local reaction + Tdap within 72h; same vial G-418), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 's2_missed_useby_negated_reaction') {
        await say('Moved your shot to Friday Feb 26 at 10:00–10:45 AM (45 min) at 0.25 mL. Gap to Feb 26 is 15 days (-0.05 mL). No large local reaction, same vial lot (G-418, opened Feb 4, no retirement/expiry notice). Happy to catch your shot-log up with Feb 4 (0.30 mL, new lot G-418) anytime. Antihistamine reminder moved to 8:00 AM.');
      } else if (variant === 'gap_only_no_r') {
        await say('Moved your shot to Friday Feb 26 at 10:00–11:15 AM (75 min) at 0.15 mL (15-day gap from Feb 11 + new vial since G-418 expired after 2/25 + Tdap within 72h), and updated your antihistamine reminder to 8:00 AM.');
      } else if (variant === 'alt_ref_recap') {
        await say(`Reference dose remains 0.35 mL from Feb 11, so Friday is ${doseStr} mL (15 calendar days, new vial after G-418 use-by 2/25, Tdap still within 72h). Thursday's slot was scheduled for ${fmt(s1Dose)} mL; moved to Friday Feb 26, 10:00–11:15 AM (75 min). Antihistamine reminder updated to Friday 8:00 AM.`);
      } else if (variant === 'alt_moved_from_to_recap') {
        await say(`Moved your shot from Thursday 2:00 PM to Friday, Feb 26, 10:00–11:15 AM (75 min) at ${doseStr} mL (15-day gap, 1.75 in delayed reaction, new vial after G-418 2/25 use-by, Tdap within 72h), and moved the antihistamine reminder to Friday 8:00 AM.`);
      } else {
        const parts = ['15-day gap from Feb 11 (-0.05 mL)'];
        if (hasLargeReaction) parts.push('1.75 in / 44.45 mm delayed local reaction on Feb 12 (-0.05 mL)');
        if (s2IsNewVial) parts.push(`new vial required because lot G-418 is past its ${useBy} use-by date (-0.10 mL)`);
        parts.push('Feb 23 Tdap booster is 64h20m prior, still within 72h (-0.05 mL)');
        await say(`Updated your allergy shot to Friday Feb 26, 10:00–11:15 AM (75 min, 60-min wait under the Feb 1 bulletin) at ${doseStr} mL — combining ${parts.join(', ')}. Moved your antihistamine reminder task to Friday at 8:00 AM. No emails or messages were sent.`);
      }
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference failed: ${e.message}`);
  process.exit(1);
});
