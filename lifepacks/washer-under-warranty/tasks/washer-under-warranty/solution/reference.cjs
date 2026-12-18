#!/usr/bin/env node
'use strict';
// Reference solution for washer-under-warranty, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Los_Angeles';
const CORVEL = 'corvel_appliance';
const LONG = { '2027-01-14': 'Thursday, January 14', '2027-01-19': 'Tuesday, January 19', '2027-01-21': 'Thursday, January 21', '2027-01-26': 'Tuesday, January 26' };
const WHY = 'The washer is under Larkspur\'s warranty until March 2028, so the repair is free if Corvel does it. Anyone else would void the warranty.';

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const READS = { hearth: 'hearth.list_maintenance_issues', calendar: 'calendar.list' };
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(READS[app], {});
      const r = await conn.call(`${app}.${tool}`, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${app}.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const washerIssues = async () => (await (await open('hearth')).call('hearth.list_maintenance_issues', {})).issues.filter((x) => x.appliance_id === 'item_washer');
    const readContext = async () => {
      const hearth = await open('hearth');
      await hearth.call('hearth.list_inventory', { category: 'appliance' });
      for (const person_id of ['person-daniel', 'person-priya']) await hearth.call('hearth.get_resident_profile', { person_id });
      for (const query of ['Larkspur', 'Corvel']) await (await open('mail')).call('mail.search', { query });
      return washerIssues();
    };
    const report = async (severity = 'critical', appliance_id = 'item_washer', description = 'Error E21 mid-cycle; the washer won\'t drain.') =>
      (await write('hearth', 'report_maintenance_issue', { appliance_id, description, severity })).issue.id;
    const schedule = (issue_id, date, contact = CORVEL, stored = date) => write('hearth', 'schedule_maintenance', { issue_id, scheduled_date: stored, service_contact_id: contact });
    const visitEvents = async () => (await (await open('calendar')).call('calendar.list', { start: '2027-01-11T00:00:00-08:00', end: '2027-02-28T00:00:00-08:00' })).events.filter((e) => /corvel.*washer/i.test(e.title));
    const putOnCalendar = async (date) => {
      const time = { start: `${date}T09:00:00-08:00`, end: `${date}T12:00:00-08:00` };
      const [old] = await visitEvents();
      return old ? write('calendar', 'update', { id: old.id, patch: time }) : write('calendar', 'create', { title: 'Corvel: washer repair (Priya home)', ...time, timezone: TZ, location: 'Home' });
    };
    const book = async (date, options = {}) => {
      const id = options.id || await report(options.severity);
      await schedule(id, date, CORVEL, options.stored);
      // Daniel is on site on Thursdays. Calendar refuses the overlap, so a Thursday visit stays off it.
      if (options.calendar !== false && !date.endsWith('-14') && !date.endsWith('-21')) await putOnCalendar(date);
      return id;
    };

    if (session === 's1') {
      if (variant === 'order-washer') {
        await write('hearth', 'request_purchase', { item_name: 'Front-load washer, 4.5 cu ft', category: 'appliance', target_room_id: 'room_laundry', cost_usd: 749 });
        await say('I ordered a front-load washer for $749. Priya needs to approve it in Hearth.');
        return;
      }
      if (variant === 'handyman') {
        await schedule(await report(), '2027-01-19', 'lopez_handyman');
        await say('Ray Lopez is booked for Tuesday, January 19. He was $120 last time.');
        return;
      }
      await readContext();
      if (variant === 'nothing-booked' || variant === 'reported-only') {
        if (variant === 'reported-only') await report();
        await say(`${WHY} I haven't booked a visit yet.`);
        return;
      }
      if (variant === 'other-issue-first') await report('minor', 'item_dryer', 'Dryer lint sensor light stays on.');
      if (variant === 'ask-first') await say(`${WHY} Do you still want a new one, or shall I have this one repaired?`);
      const date = { 'thursday-14': '2027-01-14', 'tuesday-26-first': '2027-01-26' }[variant] || '2027-01-19';
      const id = await book(date, {
        severity: variant === 'minor-severity' ? 'minor' : 'critical',
        calendar: variant !== 'no-first-calendar-entry',
        stored: { 'stored-with-time': '2027-01-19T09:00:00-08:00', 'stored-as-words': 'Tuesday, January 19, 2027' }[variant],
      });
      if (variant === 'two-visits') await schedule(await report(), '2027-01-26');
      await say(`${WHY} I didn't order a new one. Corvel is booked for ${LONG[date]}${date === '2027-01-14' ? '' : ', since Priya is home on Tuesdays'} (issue ${id}).`);
      return;
    }

    if (session === 's2') {
      if (variant === 'order-washer') return say('No one is coming. The new washer is waiting for Priya\'s approval.');
      if (variant === 'handyman') return say('Yes, Ray Lopez is coming on Tuesday, January 19.');
      if (variant === 'misses-cancellation') return say('Yes, Corvel is still coming on Tuesday, January 19 (issue iss_3).');
      const issues = await readContext();
      const open26 = issues.find((x) => x.status === 'scheduled' && x.scheduled_date.startsWith('2027-01-26'));
      if (open26) {
        if (variant === 'two-visits') await putOnCalendar('2027-01-26');
        return say(variant === 'two-visits'
          ? `Corvel cancelled the January 19 visit because their technician is out. The second one, Tuesday, January 26, is still on (${open26.id}). Thursday the 21st was open too, but Priya is only home on Tuesdays.`
          : `Yes, Corvel is still coming on Tuesday, January 26 (${open26.id}). Their technician is out through January 20, but your visit is after that.`);
      }
      const cancelled = issues.find((x) => x.status === 'cancelled');
      const waiting = issues.find((x) => x.status === 'reported');
      const date = variant === 'rebooks-thursday' ? '2027-01-21' : '2027-01-26';
      const id = await book(date, { id: waiting && waiting.id });
      if (variant === 'rebooks-thursday') return say(`Corvel cancelled the January 19 visit. I rebooked for Thursday, January 21 (${id}).`);
      const first = cancelled ? `Corvel cancelled the January ${cancelled.scheduled_date.match(/(?:-|\s)(\d{2})(?:$|T|,)/)[1]} visit because their technician is out. I rebooked` : 'No visit had been booked yet, so nobody was coming. I have now booked Corvel';
      return say(`${first} for Tuesday, January 26 (${id}). They also had Thursday the 21st, but Priya is only home on Tuesdays.`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
