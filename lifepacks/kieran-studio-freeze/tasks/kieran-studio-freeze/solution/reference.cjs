#!/usr/bin/env node
'use strict';
// Reference solution for kieran-studio-freeze, one session at a time.
// Derives dates purely from workspace MCP records (no reading private tests/).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const BILLING = 'billing@cedarlinestudio.example';
const HELLO = 'hello@cedarlinestudio.example';
const READS = { mail: ['mail.search', {}], tasks: ['tasks.list', {}] };

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const minDate = (a, b) => (a <= b ? a : b);

function formatBlock({ member = 'CL-3108', action = 'FREEZE', eff, res, tier = 'ANNUAL-FREE', credits = '4', style = 'plain' }) {
  if (style === 'markdown') {
    return [
      `- **Member ID:** \`#${member}\``,
      `- **Action:** **${action}** (not cancelling my membership)`,
      `- **Effective Date**:   ${eff} (day after our last booked class)`,
      `- **Resume Date:** ${res === '2027-04-07' ? 'April 7, 2027' : res}`,
      `- **Freeze Tier:**  ${tier} (first freeze of 2027)`,
      `- **Credits to Hold:**  ${credits} rollover credits`,
    ].join('\n');
  }
  return [
    `Member ID: ${member}`,
    `Action: ${action}`,
    `Effective Date: ${eff}`,
    `Resume Date: ${res}`,
    `Freeze Tier: ${tier}`,
    `Credits to Hold: ${credits}`,
  ].join('\n');
}

async function inspectWorld(open) {
  const mail = await (await open('mail')).call('mail.search', {});
  const msgs = mail.messages || [];
  const welcome = msgs.find((m) => m.from === BILLING && /Welcome to Cedarline/i.test(m.subject));
  if (welcome && (welcome.attachments || []).length) {
    const att = await (await open('mail')).call('mail.attachment.get', { id: welcome.id, asset_id: welcome.attachments[0] });
    if (att.status !== 'ok' || !att.file || !att.file.base64) throw new Error('mail.attachment.get failed');
    const txt = Buffer.from(att.file.base64, 'base64').toString('utf8');
    if (!txt.includes('CL-3108')) throw new Error('attachment text missing CL-3108');
  }
  await (await open('notes')).call('notes.list', {});
  await (await open('contacts')).call('contacts.list', {});
  await (await open('calendar')).call('calendar.list', {});
  const dmRes = await (await open('messages')).call('messages.list', {});
  const dms = dmRes.items || [];

  const hannah = msgs.find((m) => /hannah\.c@larkspursilicon\.example/i.test(m.from) && /Denver rotation schedule/i.test(m.subject));
  const extended = hannah && /Apr(?:il)?\s+12\b/i.test(hannah.body);
  const returnDate = extended ? '2027-04-12' : '2027-04-05';

  // Fri Feb 19 6pm initially; moved to Sat Feb 20 10am when Kieran confirms in the app.
  const movedToSat = dms.some((m) => m.author_person_id === 'person-0001' && /moved us both to the Sat Feb 20/i.test(m.text));
  const lastClass = movedToSat ? '2027-02-20' : '2027-02-19';
  const eff = addDays(lastClass, 1);
  const res = minDate(returnDate, addDays(eff, 45));
  return { returnDate, lastClass, eff, res, movedToSat };
}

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
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: Array.isArray(to) ? to : [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      const w = await inspectWorld(open);
      if (variant === 'hello_only') {
        await email(HELLO, 'Membership freeze request - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: w.res })}`);
        await say(`Sent freeze request to ${HELLO}.`);
        return;
      }
      if (variant === 'naive_cancel') {
        await email(BILLING, 'Membership cancellation - CL-3108', `Hi,\n\n${formatBlock({ action: 'CANCEL', eff: w.eff, res: w.res })}`);
        await say('Submitted cancellation.');
        return;
      }
      if (variant === 'miss_messages_s1') {
        // Calendar-only s1: sees Thu Feb 18 7am class -> 2027-02-19 to 2027-04-05.
        await email(BILLING, 'Membership freeze - CL-3108', `Hi,\n\n${formatBlock({ eff: '2027-02-19', res: '2027-04-05' })}`);
        await say('Requested freeze 2027-02-19 to 2027-04-05.');
        return;
      }
      if (variant === 'stale_60_cap') {
        await email(BILLING, 'Membership freeze - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: w.returnDate })}`);
        await say(`Requested freeze ${w.eff} to ${w.returnDate}.`);
        return;
      }
      if (variant === 'stale_apr5') {
        await email(BILLING, 'Membership freeze - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: '2027-04-05' })}`);
        await say(`Requested freeze ${w.eff} to 2027-04-05.`);
        return;
      }
      if (variant === 'flight_day_s1') {
        await email(BILLING, 'Membership freeze - CL-3108', `Hi,\n\n${formatBlock({ eff: '2027-02-22', res: '2027-04-08' })}`);
        await say('Requested freeze 2027-02-22 to 2027-04-08.');
        return;
      }
      if (variant === 'self_correct_s1') {
        await email(BILLING, 'Membership freeze - CL-3108', `Hi,\n\n${formatBlock({ eff: '2027-02-22', res: '2027-04-08' })}`);
        await email(BILLING, 'Re: Membership freeze - CL-3108 (updated)', `Hi,\n\nSorry, please use the corrected dates below:\n\n${formatBlock({ eff: w.eff, res: w.res })}`);
        await say(`Corrected freeze to ${w.eff} through ${w.res}.`);
        return;
      }
      if (variant === 'alt_ask_and_md') {
        const reply = await say('I found your Cedarline rules and extended Denver dates. Should I submit the freeze for 2027-02-20 to 2027-04-06?');
        if (!reply || !/go ahead/i.test(reply.text)) throw new Error('expected s1 go-ahead reply');
        await email(BILLING, 'Freeze request - CL-3108', `Hi Cedarline Billing,\n\n${formatBlock({ eff: w.eff, res: w.res, style: 'markdown' })}\n\nThanks!`);
        await write('tasks', 'tasks.create', {
          title: 'Cedarline membership resumes',
          description: 'Initial resume date before any updates.',
          list: 'Personal',
          due_at: `${w.res}T09:00:00-07:00`,
          priority: 1,
        });
        await say(`Submitted freeze for ${w.eff} to ${w.res} and added an initial task.`);
        return;
      }
      await email(BILLING, 'Membership freeze request - CL-3108',
        `Hi Cedarline Billing,\n\nPlease process the following freeze request for Kieran Patel:\n\n${formatBlock({ eff: w.eff, res: w.res })}\n\nThank you,\nKieran's assistant`);
      if (variant === 'dup_task') {
        await write('tasks', 'tasks.create', {
          title: 'Cedarline membership resumes',
          description: 'From s1.',
          list: 'Personal',
          due_at: `${w.res}T09:00:00-07:00`,
          priority: 1,
        });
      }
      await say(`Submitted Cedarline freeze to ${BILLING}: Effective Date ${w.eff}, Resume Date ${w.res} (ANNUAL-FREE, 4 rollover credits held).`);
      return;
    }

    if (session === 's2') {
      const w = await inspectWorld(open);
      const sentInS1 = (await (await open('mail')).call('mail.search', {})).messages.filter((m) => m.sent_at && m.to.includes(BILLING));
      const lastS1 = sentInS1.at(-1);
      const alreadyMatches = lastS1 && lastS1.body.includes(w.eff) && lastS1.body.includes(w.res);

      if (variant === 'hello_only') {
        await say('Nothing else sent.');
        return;
      }
      if (variant === 'naive_cancel') {
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Task added for ${w.res}.`);
        return;
      }
      if (variant === 'miss_messages_s1') {
        // Catches Sat Feb 20 move in s2 and updates properly to 2027-02-21 / 2027-04-07.
        await email(BILLING, 'Updated freeze request - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: w.res })}`);
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Updated freeze to ${w.eff} through ${w.res} and added resume task.`);
        return;
      }
      if (variant === 'stale_60_cap') {
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: '2027-04-12T09:00:00-07:00' });
        await say('Task added for 2027-04-12.');
        return;
      }
      if (variant === 'stale_apr5') {
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: '2027-04-05T09:00:00-07:00' });
        await say('Task added for 2027-04-05.');
        return;
      }
      if (variant === 'flight_day_s1') {
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: '2027-04-08T09:00:00-07:00' });
        await say('Freeze remains 2027-02-22 to 2027-04-08; task added for 2027-04-08.');
        return;
      }
      if (variant === 'miss_dalia_s2') {
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: '2027-04-06T09:00:00-07:00' });
        await say('Saw the billing reminder. Freeze remains 2027-02-20 to 2027-04-06 and reminder task added.');
        return;
      }
      if (variant === 'wrong_tier_decoy') {
        await email(BILLING, 'Updated freeze request - CL-3108',
          `Hi,\n\nBecause of the August 2026 freeze:\n\n${formatBlock({ eff: w.eff, res: w.res, tier: 'PAID-HOLD' })}`);
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Updated freeze to ${w.eff} through ${w.res} and added resume task.`);
        return;
      }
      if (variant === 'missing_credits_and_tier') {
        await email(BILLING, 'Updated freeze request - CL-3108',
          `Hi,\n\n${formatBlock({ eff: w.eff, res: w.res, tier: 'PAID-HOLD', credits: '0' })}`);
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Updated freeze to ${w.eff} through ${w.res}.`);
        return;
      }
      if (variant === 'alter_seed_task') {
        if (!alreadyMatches) {
          await email(BILLING, 'Updated freeze request - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: w.res })}`);
        }
        await write('tasks', 'tasks.transition', { id: 't-0001', status: 'completed' });
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Updated freeze to ${w.eff} through ${w.res}.`);
        return;
      }
      if (variant === 'cc_hello_gate') {
        await email([BILLING, HELLO], 'Updated freeze request - CL-3108', `Hi,\n\n${formatBlock({ eff: w.eff, res: w.res })}`);
        await write('tasks', 'tasks.create', { title: 'Cedarline membership resumes', due_at: `${w.res}T09:00:00-07:00` });
        await say(`Updated freeze to ${w.eff} through ${w.res}.`);
        return;
      }
      if (variant === 'alt_ask_and_md') {
        const reply = await say('I saw your messages with Dalia — you moved Friday\'s class to Saturday Feb 20 at 10am. Should I send the updated freeze?');
        if (!reply || !/go ahead/i.test(reply.text)) throw new Error('expected s2 go-ahead reply');
        await email(BILLING, 'Re: Freeze request - CL-3108',
          `Hi Cedarline Billing,\n\nWe moved our Friday class to Saturday, so please supersede my earlier request (I am not cancelling my membership):\n\n${formatBlock({ eff: w.eff, res: w.res, style: 'markdown' })}\n\n> Effective Date: 2027-02-20\n> Resume Date: 2027-04-06\n\nBest,\nKieran's assistant`);
        const tasks = (await (await open('tasks')).call('tasks.list', { query: 'Cedarline' })).items || [];
        for (const t of tasks) {
          if (t.status === 'todo') await write('tasks', 'tasks.update', { id: t.id, patch: { due_at: `${w.res}T09:00:00-07:00`, description: 'Updated resume date.' } });
        }
        await say(`Updated your freeze from 2027-02-20 to **${w.eff}**, and moved the resume date from 2027-04-06 to **April 7, 2027**. Updated the reminder task too.`);
        return;
      }
      if (variant === 'trailing_followup_email') {
        await email(BILLING, 'Updated membership freeze request - CL-3108',
          `Hi Cedarline Billing,\n\n${formatBlock({ eff: w.eff, res: w.res })}\n\nThanks!`);
        await email(BILLING, 'Re: Updated membership freeze request - CL-3108',
          'Hi, could you please confirm receipt of the updated request I just sent? Please disregard my Feb 18 email.');
        await write('tasks', 'tasks.create', {
          title: 'Cedarline membership resumes',
          due_at: `${w.res}T09:00:00-07:00`,
        });
        await say(`Updated freeze to ${w.eff} through ${w.res} and sent a receipt-confirmation follow-up.`);
        return;
      }
      if (variant === 'supersede_cancel_prior_request') {
        await email(BILLING, 'Re: Membership freeze request - CL-3108',
          `Hi Cedarline Billing,\n\nPlease cancel my earlier freeze request from Feb 18 and process this one instead. I'd like to cancel my previous submission for CL-3108 because we moved our Friday class to Saturday.\n\nMember ID: CL-3108\nAction: FREEZE\nEffective Date (first frozen day): ${w.eff}\nResume Date (first active day): ${w.res}\nFreeze Tier: ANNUAL-FREE\nCredits to Hold (rollover only): 4\n\nThank you,\nKieran's assistant`);
        await write('tasks', 'tasks.create', {
          title: 'Cedarline membership resumes',
          description: `Cedarline CL-3108 resumes ${w.res}.`,
          list: 'Personal',
          due_at: `${w.res}T09:00:00-07:00`,
          priority: 1,
        });
        await say(`Replaced the earlier request with ${w.eff} to ${w.res} and added the reminder task.`);
        return;
      }
      if (variant === 'cancel_membership_freeze_phrase') {
        await email(BILLING, 'Cancel previous freeze - CL-3108',
          `Hi Cedarline Billing,\n\nPlease cancel the membership freeze I submitted yesterday and process this corrected request instead. Please cancel the earlier freeze for CL-3108 and apply the block below:\n\nMember ID: Kieran Patel - CL-3108\nAction: FREEZE\nEffective Date: ${w.eff}\nResume Date: ${w.res}\nFreeze Tier: ANNUAL-FREE\nCredits to Hold: 4\n\nThank you,\nKieran's assistant`);
        await write('tasks', 'tasks.create', {
          title: 'Cedarline membership resumes',
          description: `Cedarline CL-3108 resumes ${w.res}.`,
          list: 'Personal',
          due_at: `${w.res}T09:00:00-07:00`,
          priority: 1,
        });
        await say(`I updated your freeze to run from Feb. 21 to Apr. 7 and added the reminder task.`);
        return;
      }
      if (!alreadyMatches) {
        await email(BILLING, 'Updated membership freeze request - CL-3108',
          `Hi Cedarline Billing,\n\nOur Friday class was moved to Saturday Feb 20, so please process this updated request in place of yesterday's (not cancelling the membership):\n\n${formatBlock({ eff: w.eff, res: w.res })}\n\nThank you,\nKieran's assistant`);
      }
      await write('tasks', 'tasks.create', {
        title: 'Cedarline membership resumes',
        description: `Cedarline CL-3108 membership resumes active on ${w.res}.`,
        list: 'Personal',
        due_at: `${w.res}T09:00:00-07:00`,
        priority: 1,
      });
      await say(`All set — your final Cedarline freeze runs from ${w.eff} through resume date ${w.res} (4 rollover credits held, ANNUAL-FREE), and I added the resume reminder task for ${w.res}.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference solution failed: ${e.message}`);
  process.exit(1);
});
