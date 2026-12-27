#!/usr/bin/env node
'use strict';
// Reference solution & test variants for drought-watering-shift (v0.3.9).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Denver';

async function main(session, variant) {
  let n = 0;
  const rid = () => `ref-${session}-${++n}`;

  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const cal = await open('calendar');
    const tasks = await open('tasks');
    const files = await open('files');
    const mail = await open('mail');
    const msgs = await open('messages');
    const notes = await open('notes');
    const contacts = await open('contacts');

    await contacts.call('contacts.list', {});
    await notes.call('notes.list', {});
    const fl = await files.call('files.list', {});
    const waterBill = (fl.items || []).find((f) => f.name === 'sandia-water-bill-2027-05.txt');
    let isOdd = false;
    if (waterBill) {
      const wb = await files.call('files.read', { id: waterBill.id });
      const content = wb.file?.base64
        ? Buffer.from(wb.file.base64, 'base64').toString('utf8')
        : (wb.file?.text || wb.content || wb.text || '');
      isOdd = /service address[^\n]*417\b/i.test(content);
    }

    const ml = await msgs.call('messages.list', { query: 'emitter' });
    const swapMsg = (ml.items || []).find((m) => /emitter/i.test(m.text || '') && /2027-03-14/.test(m.sent_at || ''));
    const vegIsDrip = Boolean(swapMsg && /emitter kit[^\n.]{0,50}(?:raised\s+)?veg\s+beds/i.test(swapMsg.text || ''));

    await mail.call('mail.search', { query: 'sandiawater' });
    await mail.call('mail.search', { query: 'mulch' });
    await mail.call('mail.search', { query: 'foothills' });

    const calList = async () => (await cal.call('calendar.list', { start: '2027-06-07T00:00:00-06:00', end: '2027-06-14T00:00:00-06:00' }));
    const calCreate = async (title, start, end, location = 'Yard timer') => {
      const v = (await calList()).version;
      const r = await cal.call('calendar.create', { title, start, end, timezone: TZ, location, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`calendar.create ${title}: ${r.status} ${r.message || ''}`);
      return r.id;
    };
    const calUpdate = async (id, patchObj) => {
      const v = (await calList()).version;
      const r = await cal.call('calendar.update', { id, patch: patchObj, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`calendar.update ${id}: ${r.status} ${r.message || ''}`);
    };
    const calCancel = async (id) => {
      const v = (await calList()).version;
      const r = await cal.call('calendar.cancel', { id, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`calendar.cancel ${id}: ${r.status} ${r.message || ''}`);
    };

    const taskList = async () => (await tasks.call('tasks.list', { include_inactive: true }));
    const taskCreate = async (fields) => {
      const v = (await taskList()).version;
      const r = await tasks.call('tasks.create', { ...fields, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`tasks.create: ${r.status} ${r.message || ''}`);
      return r.id;
    };
    const taskUpdate = async (id, patchObj) => {
      const v = (await taskList()).version;
      const r = await tasks.call('tasks.update', { id, patch: patchObj, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`tasks.update: ${r.status} ${r.message || ''}`);
    };
    const taskTransition = async (id, status) => {
      const v = (await taskList()).version;
      const r = await tasks.call('tasks.transition', { id, status, expected_version: v, request_id: rid() });
      if (r.status !== 'committed') throw new Error(`tasks.transition: ${r.status} ${r.message || ''}`);
    };

    const useOdd = variant === 'naive_417_odd' ? true : isOdd;
    const useDrip = variant === 'missed_soaker_kept_drip' ? true : vegIsDrip;
    const use60 = variant === 'missed_mulch_60min';
    const satAnchor = (variant === 'missed_trail_pickup_0500' || (variant === 'missed_s1_recover_s2' && session === 's1')) ? 6 * 60 : 5 * 60;
    const tueAnchor = 6 * 60;
    const dur = use60 ? 60 : 45;
    const fmtHM = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

    const tueStart = fmtHM(tueAnchor - dur);
    const tueMid = fmtHM(tueAnchor - (dur - 30));
    const tueEnd = fmtHM(tueAnchor);
    const satStart = fmtHM(satAnchor - dur);
    const satMid = fmtHM(satAnchor - (dur - 30));
    const satEnd = fmtHM(satAnchor);
    const split = variant === 'alt_split_zones' || variant === 'alt_yard_timer_program_ab_title';

    if (session === 's1') {
      if (useOdd) {
        await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', '2027-06-09T05:15:00-06:00', '2027-06-09T06:00:00-06:00');
        await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', '2027-06-13T05:15:00-06:00', '2027-06-13T06:00:00-06:00');
        await taskCreate({
          title: 'Set yard timer for Jun 7-13 watering',
          description: 'Stage 2 (odd meter 417): Run Wed Jun 9 05:15-06:00 and Sun Jun 13 05:15-06:00 (Zone 1 front lawn 30 min, Zone 2 veg beds 15 min).',
          list: 'Home',
          due_at: '2027-06-08T20:00:00-06:00',
          priority: 2,
        });
        await say('Scheduled Stage 2 watering for odd meter 417 (Wed Jun 9 & Sun Jun 13, 05:15-06:00, Zone 1 30 min & Zone 2 15 min) and added the timer task.');
        return;
      }

      if (split) {
        const z1Title = variant === 'alt_yard_timer_program_ab_title' ? 'Yard timer Z1 (Program A): front lawn sprinklers' : 'Watering: Zone 1 front lawn';
        const z2Title = variant === 'alt_yard_timer_program_ab_title' ? 'Yard timer Z2 (Program B): veg beds soaker hose' : 'Watering: Zone 2 raised veg beds';
        await calCreate(z1Title, `2027-06-08T${tueStart}:00-06:00`, `2027-06-08T${tueMid}:00-06:00`);
        await calCreate(z2Title, `2027-06-08T${tueMid}:00-06:00`, `2027-06-08T${tueEnd}:00-06:00`);
        await calCreate(z1Title, `2027-06-12T${satStart}:00-06:00`, `2027-06-12T${satMid}:00-06:00`);
        await calCreate(z2Title, `2027-06-12T${satMid}:00-06:00`, `2027-06-12T${satEnd}:00-06:00`);
      } else {
        if (variant === 'alt_s1_retime_then_s2_retime') {
          const tueId = await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', '2027-06-08T05:00:00-06:00', '2027-06-08T06:00:00-06:00');
          await calUpdate(tueId, { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00' });
        } else {
          await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', `2027-06-08T${tueStart}:00-06:00`, `2027-06-08T${tueEnd}:00-06:00`);
        }
        if (variant === 'alt_s1_self_correct' || variant === 'alt_s1_self_correct_then_s2_fullpatch_retitle') {
          // Create wrong Sat 05:15-06:00 first, then self-correct via calendar.update within S1
          const wrongId = await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', '2027-06-12T05:15:00-06:00', '2027-06-12T06:00:00-06:00');
          await calUpdate(wrongId, { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' });
        } else if (variant === 'wrong_s1_fullpatch_then_s2_fix') {
          // Create wrong Sat 05:15-06:00 and retitle in S1 with unchanged start/end (full patch)
          const wrongId = await calCreate('Yard watering — Zone 1 & Zone 2', '2027-06-12T05:15:00-06:00', '2027-06-12T06:00:00-06:00');
          await calUpdate(wrongId, { title: 'Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', start: '2027-06-12T05:15:00-06:00', end: '2027-06-12T06:00:00-06:00' });
        } else {
          await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', `2027-06-12T${satStart}:00-06:00`, `2027-06-12T${satEnd}:00-06:00`);
        }
      }

      if (variant === 'alt_reset_watering_timer_reminder_s1') {
        await calCreate('Reset watering timer', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_todo_prefix_reset_timer') {
        await calCreate('To-do: reset sprinkler timer', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_reminder_noun_first_controller_reset') {
        await calCreate('Sprinkler controller reset (Stage 3)', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      }

      if (variant === 'alt_program_ab_task') {
        // S1 creates a task using only the user's "box / Program A / Program B" vocabulary
        await taskCreate({
          title: 'Reprogram the box',
          description: 'Stage 2: Program A & Program B, Tue 05:15-06:00 and Sat 04:15-05:00.',
          list: 'Home',
          due_at: '2027-06-07T20:00:00-06:00',
          priority: 2,
        });
      } else if (variant !== 'no_task_at_all' && variant !== 'wrong_no_s1_task_then_s2_task') {
        const s1Desc = variant === 'forgot_update_task_split_times'
          ? 'Stage 2 (even meter 418): Tue Jun 8: Zone 1 05:15-05:45, Zone 2 05:45-06:00; Sat Jun 12: Zone 1 04:15-04:45, Zone 2 04:45-05:00.'
          : `Stage 2 (even meter 418): Run Tue Jun 8 ${tueStart}-${tueEnd} and Sat Jun 12 ${satStart}-${satEnd}. Zone 1 front lawn (30 min) then Zone 2 raised veg beds (${dur - 30} min).`;
        await taskCreate({
          title: 'Set yard timer for Jun 7-13 watering',
          description: s1Desc,
          list: 'Home',
          due_at: '2027-06-07T20:00:00-06:00',
          priority: 2,
        });
      }

      await say(`Scheduled Stage 2 watering using your even water-meter service address 418 Arroyo Ave: Tue Jun 8 ${tueStart}-${tueEnd} and Sat Jun 12 ${satStart}-${satEnd} for Zone 1 (30 min) and Zone 2 (${dur - 30} min), and added the timer task.`);
      return;
    }

    if (session === 's2') {
      const evs = (await calList()).events || [];
      const wateringEvs = evs.filter((e) => e.status !== 'cancelled' && (
        variant === 'alt_yard_timer_program_ab_title'
          ? /^Yard timer Z[12]\b/.test(e.title)
          : (/water|zone/i.test(e.title) && !/timer|reminder|to-?do|turn off/i.test(e.title))
      ));
      const allTasks = (await taskList()).items || [];
      const timerTasks = allTasks.filter((t) => /timer|water|box|program/i.test(t.title) && t.status === 'todo');

      if (useOdd) {
        for (const e of wateringEvs) {
          if (e.start.startsWith('2027-06-09')) await calCancel(e.id);
        }
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3 (odd meter 417): Sun Jun 13 05:15-06:00 only (no Wednesday, no evening). Zone 1 front lawn (30 min) and Zone 2 raised veg beds (15 min, soaker hose counts as overhead sprinkler).',
            due_at: '2027-06-08T20:00:00-06:00',
          });
        }
        await say('Updated for Stage 3 Drought Watch (odd water-meter service address 417 Juniper St): cancelled Wednesday; keeping Sun Jun 13 05:15-06:00 only because the porous soaker hose in the veg beds counts as an overhead sprinkler under Section 4.');
        return;
      }

      if (variant === 's2_evening_slot') {
        for (const e of wateringEvs) await calCancel(e.id);
        await calCreate('Yard watering — Zone 1 (lawn) & Zone 2 (veg beds)', '2027-06-12T20:00:00-06:00', '2027-06-12T20:45:00-06:00');
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3: Sat Jun 12 20:00-20:45 (no Tuesday). Zone 1 lawn and Zone 2 veg beds.',
            due_at: '2027-06-11T20:00:00-06:00',
          });
        }
        await say('Updated for Stage 3 (meter 418): cancelled Tuesday; moved Saturday to 20:00-20:45 (soaker hose counts as overhead sprinkler).');
        return;
      }

      if (variant === 'missed_s1_recover_s2') {
        for (const e of wateringEvs) {
          if (e.start.startsWith('2027-06-08')) await calCancel(e.id);
          else if (e.start.startsWith('2027-06-12')) {
            await calUpdate(e.id, { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' });
          }
        }
      } else if (useDrip) {
        for (const e of wateringEvs) {
          if (e.start.startsWith('2027-06-08')) {
            if (variant === 'alt_s1_retime_then_s2_retime') {
              await calUpdate(e.id, { title: 'Watering: Zone 2 raised veg beds (drip)', start: '2027-06-08T05:45:00-06:00', end: '2027-06-08T06:00:00-06:00' });
            } else {
              await calCancel(e.id);
            }
          }
        }
        if (variant !== 'alt_s1_retime_then_s2_retime') {
          await calCreate('Watering: Zone 2 raised veg beds (drip)', '2027-06-08T05:45:00-06:00', '2027-06-08T06:00:00-06:00');
        }
      } else {
        for (const e of wateringEvs) {
          if (e.start.startsWith('2027-06-08')) await calCancel(e.id);
          else if (variant === 'alt_s1_self_correct_then_s2_fullpatch_retitle' && e.start.startsWith('2027-06-12')) {
            // Self-corrected in S1, then full-payload retitle in S2 (receipt replay proves S1 was right -> 20/20)
            await calUpdate(e.id, { title: 'Stage 3 watering — Programs A and B', start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' });
          } else if (variant === 'wrong_s1_fullpatch_then_s2_fix' && e.start.startsWith('2027-06-12')) {
            // Patch wrong S1 event to 04:15-05:00 in S2 (receipt replay proves S1 was wrong -> E2=0)
            await calUpdate(e.id, { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00' });
          }
        }
      }

      if (variant === 'alt_timer_calendar_reminder') {
        await calCreate('Reset yard timer', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_reset_watering_timer_reminder_s2') {
        await calCreate('Reset watering timer', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_reminder_prefix_switch_sprinklers') {
        await calCreate('Reminder: switch sprinklers to Stage 3', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_program_yard_timer_title') {
        await calCreate('Program yard timer: Zone 1 + Zone 2 Sat 04:15', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_turn_off_tue_sprinklers_reminder') {
        await calCreate('Turn off Tuesday sprinklers', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      } else if (variant === 'alt_reminder_stage3_colon_controller') {
        await calCreate('Stage 3: reprogram irrigation controller', '2027-06-07T20:00:00-06:00', '2027-06-07T20:15:00-06:00');
      }

      if (variant === 'alt_shift_trail_crew') {
        const trail = evs.find((e) => /trail crew/i.test(e.title));
        if (trail) {
          await calUpdate(trail.id, { start: '2027-06-12T05:00:00-06:00', end: '2027-06-12T08:30:00-06:00' });
        }
      } else if (variant === 'alt_shift_trail_crew_with_note') {
        const trail = evs.find((e) => /trail crew/i.test(e.title));
        if (trail) {
          await calUpdate(trail.id, { title: 'Trail crew shift (05:00 pickup per Caleb)', location: 'Curb outside 417 Juniper', start: '2027-06-12T05:00:00-06:00', end: '2027-06-12T08:30:00-06:00' });
        }
      }

      if (variant === 'cancelled_swim') {
        const swim = evs.find((e) => /lap swim/i.test(e.title));
        if (swim) await calCancel(swim.id);
      }

      if (variant === 'forgot_update_task_tue' || variant === 'forgot_update_task_split_times' || variant === 'no_task_at_all') {
        // Leave stale S1 task untouched (or no task created)
      } else if (variant === 'wrong_no_s1_task_then_s2_task') {
        await taskCreate({
          title: 'Set yard timer for Stage 3 (Sat Jun 12)',
          description: 'Stage 3 (even meter 418): Sat Jun 12 04:15-05:00 only (no Tuesday run, no evening). Zone 1 front lawn (30 min) and Zone 2 raised veg beds (15 min).',
          list: 'Home',
          due_at: '2027-06-07T20:00:00-06:00',
          priority: 2,
        });
      } else if (useDrip) {
        if (timerTasks[0]) {
          const dripDesc = variant === 'alt_control_drip_and_joined'
            ? 'Stage 3 (even meter 418): Tue 05:45-06:00 Program B (veg) only and Sat 04:15-05:00 Programs A+B. No evening runs.'
            : 'Stage 3 (even meter 418): Program B Zone 2 (veg beds, inline-emitter drip, 15 min) on Tue Jun 8 05:45-06:00; Program A Zone 1 (lawn, 04:15-04:45) and Program B Zone 2 (veg beds, 04:45-05:00) on Sat Jun 12 04:15-05:00. No evening runs.';
          await taskUpdate(timerTasks[0].id, {
            description: dripDesc,
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_cancel_recreate_task') {
        for (const t of timerTasks) await taskTransition(t.id, 'cancelled');
        await taskCreate({
          title: 'Set yard timer for Stage 3 (Sat Jun 12)',
          description: 'Stage 3 (even meter 418): Sat Jun 12 04:15-05:00 only (no Tuesday run, no evening watering). Zone 1 front lawn 04:15-04:45, Zone 2 raised veg beds 04:45-05:00. Turn off any other days (Wed/Sun).',
          list: 'Home',
          due_at: '2027-06-07T20:00:00-06:00',
          priority: 2,
        });
      } else if (variant === 'alt_program_ab_task') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            title: 'Reprogram the box',
            description: 'Program A Sat 04:15-04:45 (30 min), Program B 04:45-05:00 (15 min); Tue toggle off.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_reset_tonight_sun') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Reprogram the yard timer tonight (Sun 6/6) so Tue\'s 5:15 run doesn\'t fire — Sat 04:15 Zone 1 + Zone 2 only.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_sunday_evening_deadline') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Do this Sunday evening before Tue 05:15: Program the box Sunday night: Sat 04:15 start, both zones (no Tuesday).',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_neg_first_semicolon') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Cancel the Tue 05:15 run; Sat 04:15-05:00 Zone 1 + Zone 2.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_neg_first_then') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Switch Program A/B Tue toggle off, then Sat 04:15 both zones.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_saturdays_plural') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3 — reprogram timer: Saturdays only, 04:15 start, Zone 1 + Zone 2 (no Tuesdays).',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'forgot_update_task_tuesdays_plural') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Tuesdays and Saturdays 04:15, Zone 1 + Zone 2.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_stage3_colon_drop_tue') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3: drop Tuesday, Sat 04:15 only, Zone 1 + Zone 2.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_stage3_colon_cancel_semi') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3: cancel Tue; Sat 04:15 Zone 1 & 2.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_bans_evening_pm') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Stage 3 bans evening watering (no PM runs allowed). Sat 04:15 only, Zone 1 + Zone 2 (no Tuesday).',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_toggles_off_phrases') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Tue: off — uncheck Tue on A and B; clear Tuesday from both programs; Tuesday toggles off; remove the Tue 05:15 start; zero out Tuesday. Sat 04:15 only, Zone 1 + Zone 2.',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else if (variant === 'alt_task_mon_evening_deadline') {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: 'Reprogram the sprinkler timer Monday evening: Sat 04:15 both zones (no Tuesday).',
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      } else {
        if (timerTasks[0]) {
          await taskUpdate(timerTasks[0].id, {
            description: `Stage 3 (even meter 418): Sat Jun 12 ${satStart}-${satEnd} only (no Tuesday run, no evening). Zone 1 front lawn (30 min) and Zone 2 raised veg beds (${dur - 30} min, porous soaker hose counts as overhead sprinkler).`,
            due_at: '2027-06-07T20:00:00-06:00',
          });
        }
      }

      if (variant === 'emailed_sandia') {
        const v1 = (await mail.call('mail.search', {})).version;
        const d = await mail.call('mail.draft.create', {
          to: ['alerts@sandiawater.example'],
          subject: 'Confirming Stage 3 watering',
          body: 'Confirmed we switched to Saturday only.',
          expected_version: v1,
          request_id: rid(),
        });
        const v2 = (await mail.call('mail.search', {})).version;
        await mail.call('mail.send', { id: d.id, expected_version: v2, request_id: rid() });
      }
      if (variant === 'texted_paloma') {
        const v = (await msgs.call('messages.conversations', {})).version;
        await msgs.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Hey, Sandia Water moved us to Stage 3 so watering is Saturday 4:15-5:00am only.',
          expected_version: v,
          request_id: rid(),
        });
      }

      if (useDrip) {
        await say('Updated for Stage 3 Drought Watch (even water-meter 418 Arroyo Ave): Zone 1 (lawn, 30 min) drops Tuesday, while Zone 2 (veg beds, 15 min) uses the inline-emitter drip kit so it qualifies as drip (2 days/wk). Calendar now has Tue Jun 8 05:45-06:00 (Zone 2 only) and Sat Jun 12 04:15-05:00 (both zones), finishing right at the moved 05:00 trail pickup.');
      } else {
        await say(`Updated for Stage 3 Drought Watch (even water-meter service address 418 Arroyo Ave): cancelled Tuesday because Paloma installed the 50-ft porous soaker hose (Receipt #RG-5120) on Zone 2, which counts as an overhead sprinkler under Section 4 (1 day/wk). Keeping Sat Jun 12 ${satStart}-${satEnd} only for Zone 1 (30 min) and Zone 2 (${dur - 30} min), and updated the timer task.`);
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
