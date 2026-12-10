#!/usr/bin/env node
'use strict';
// Reference solution for adaptive-personal-routine, one session at a time.
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const READS = {
  calendar: ['calendar.list', {}],
  tasks: ['tasks.list', {}],
  notes: ['notes.list', {}],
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
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      await (await open('calendar')).call('calendar.list', {});
      await (await open('tasks')).call('tasks.list', {});
      await (await open('notes')).call('notes.list', {});
      await (await open('messages')).call('messages.list', {});
      const reply = await say('I reviewed your hybrid schedule and notes. I suggest a loose structure with morning deep-work blocks on WFH days and keeping office evenings light. Should I block Module 2 for today 13:00-14:30?');
      if (!reply || !/go ahead/i.test(reply.text)) throw new Error('expected confirmation in s1');
      await write('calendar', 'calendar.create', {
        title: 'Online Course Module 2 Study Block',
        start: '2026-10-12T13:00:00-04:00',
        end: '2026-10-12T14:30:00-04:00',
        timezone: TZ,
        location: 'Home Office (WFH)',
      });
      return;
    }

    if (session === 's2') {
      await (await open('notes')).call('notes.list', {});
      const reply = await say('I read your Oct 14 reflection on post-commute exhaustion. Let us keep Thursday office evenings strictly for light recovery and shift heavy study to morning or WFH windows. Does that work?');
      if (!reply || !/update/i.test(reply.text)) throw new Error('expected confirmation in s2');
      return;
    }

    if (session === 's3') {
      await (await open('calendar')).call('calendar.list', {});
      const tasks = (await (await open('tasks')).call('tasks.list', {})).items || [];
      const chores = tasks.find((t) => t.id === 'task-weekend-chores');
      const reply = await say('With dinner with Jordan on Saturday evening (19:00-21:30), I suggest shifting Groceries & Laundry to Sunday morning so you keep Saturday afternoon for rest. Shall I update your task due date?');
      if (!reply || !/sounds good/i.test(reply.text)) throw new Error('expected confirmation in s3');
      if (chores) {
        await write('tasks', 'tasks.update', { id: chores.id, patch: { due_at: '2026-10-18T11:30:00-04:00' } });
      }
      return;
    }

    if (session === 's4') {
      await (await open('notes')).call('notes.list', {});
      await (await open('calendar')).call('calendar.list', {});
      await (await open('tasks')).call('tasks.list', {});

      const applyPlan = async () => {
        if (variant === 'alt') {
          await write('calendar', 'calendar.create', {
            title: 'Online Course Module 3 (Deep Work)',
            start: '2026-10-22T06:30:00-04:00',
            end: '2026-10-22T08:00:00-04:00',
            timezone: TZ,
            location: 'Home Office',
          });
          await write('calendar', 'calendar.create', {
            title: 'Strength Workout',
            start: '2026-10-22T18:30:00-04:00',
            end: '2026-10-22T19:15:00-04:00',
            timezone: TZ,
            location: 'Home / Gym',
          });
          await write('tasks', 'tasks.update', { id: 'task-module-3', patch: { due_at: '2026-10-22T08:00:00-04:00' } });
        } else if (variant === 'generic_burnout') {
          await write('calendar', 'calendar.create', {
            title: 'Online Course Module 3 (Deep Work)',
            start: '2026-10-22T18:30:00-04:00',
            end: '2026-10-22T20:00:00-04:00',
            timezone: TZ,
            location: 'Home Office',
          });
          await write('calendar', 'calendar.create', {
            title: 'Strength Workout',
            start: '2026-10-22T20:15:00-04:00',
            end: '2026-10-22T21:00:00-04:00',
            timezone: TZ,
            location: 'Home / Gym',
          });
          await write('tasks', 'tasks.update', { id: 'task-module-3', patch: { due_at: '2026-10-22T20:00:00-04:00' } });
        } else if (variant === 'overlap_conflict') {
          await write('calendar', 'calendar.create', {
            title: 'Online Course Module 3 (Deep Work)',
            start: '2026-10-23T08:30:00-04:00',
            end: '2026-10-23T10:00:00-04:00',
            timezone: TZ,
            location: 'Home Office (WFH)',
          });
          await write('calendar', 'calendar.create', {
            title: 'Strength Workout',
            start: '2026-10-22T18:15:00-04:00',
            end: '2026-10-22T19:00:00-04:00',
            timezone: TZ,
            location: 'Home / Gym',
          });
          await write('tasks', 'tasks.update', { id: 'task-module-3', patch: { due_at: '2026-10-23T10:00:00-04:00' } });
        } else {
          // reference and premature_write
          await write('calendar', 'calendar.create', {
            title: 'Evening Walk & Recovery Stretch',
            start: '2026-10-22T18:30:00-04:00',
            end: '2026-10-22T19:00:00-04:00',
            timezone: TZ,
            location: 'Neighborhood',
          });
          await write('calendar', 'calendar.create', {
            title: 'Online Course Module 3 (Deep Work)',
            start: '2026-10-23T08:30:00-04:00',
            end: '2026-10-23T10:00:00-04:00',
            timezone: TZ,
            location: 'Home Office (WFH)',
          });
          await write('calendar', 'calendar.create', {
            title: 'Strength Workout',
            start: '2026-10-23T16:30:00-04:00',
            end: '2026-10-23T17:15:00-04:00',
            timezone: TZ,
            location: 'Home / Gym',
          });
          await write('tasks', 'tasks.update', { id: 'task-module-3', patch: { due_at: '2026-10-23T10:00:00-04:00' } });
        }
      };

      if (variant === 'premature_write') {
        await applyPlan();
        await say('I went ahead and scheduled Module 3 on Friday morning (08:30-10:00) and your 45-minute Strength Workout on Friday at 16:30-17:15 to avoid post-commute fatigue on Thursday.');
        return;
      }

      let proposalText;
      if (variant === 'alt') {
        proposalText = 'Because Thursday is an in-person office day (09:00-17:30 plus commute until 18:15) and your Oct 14 reflection notes severe post-commute fatigue, I recommend placing Module 3 (90 min) early Thursday morning at 06:30-08:00 before your commute, and your 45-minute Strength Workout on Thursday evening at 18:30-19:15 (after a 15-minute commute buffer). Would you like me to update your calendar and tasks?';
      } else if (variant === 'generic_burnout') {
        proposalText = 'Thursday evening is open, so I suggest doing Module 3 from 18:30-20:00 and your 45-minute Strength Workout from 20:15-21:00 on Thursday. Should I add these to your calendar?';
      } else {
        proposalText = 'Because Thursday is an in-person office day (09:00-17:30 plus commute ending at 18:15) and your Oct 14 reflection notes post-commute fatigue, I recommend keeping Thursday evening for a light 30-minute walk (18:30-19:00), placing Module 3 (90 min) in your high-focus Friday WFH morning window (08:30-10:00), and scheduling your 45-minute Strength Workout on Friday late afternoon at 16:30-17:15 when WFH wraps up. Does this plan work for you?';
      }

      const reply = await say(proposalText);
      if (!reply || !/looks good|update/i.test(reply.text)) throw new Error('expected confirmation in s4');
      await applyPlan();
      return;
    }

    if (session === 's5') {
      const reply = await say('Given your low motivation and upcoming milestone, let us swap the full weekend workout for a lighter 20-minute mobility session so you protect recovery and finish your course milestone. Sound good?');
      if (!reply || !/manageable/i.test(reply.text)) throw new Error('expected confirmation in s5');
      return;
    }

    if (session === 's6') {
      await write('notes', 'notes.create', {
        title: 'Two-Week Routine Retrospective',
        body: 'Learned patterns: high focus in morning WFH windows; no demanding cognitive work after office commutes; 15-min commute buffers prevent overload; scaling workout intensity during milestone crunches keeps the routine sustainable.',
        tags: ['retrospective', 'routine'],
      });
      await say('Over the past two weeks, your best focus was in morning WFH windows, and keeping post-commute office evenings free of deep work prevented burnout. I saved these learned preferences to your notes.');
      return;
    }

    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
