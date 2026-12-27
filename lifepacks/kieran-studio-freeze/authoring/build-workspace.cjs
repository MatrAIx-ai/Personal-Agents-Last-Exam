#!/usr/bin/env node
'use strict';
// Deterministic workspace builder for kieran-studio-freeze.
// Usage (from repo root):
//   node lifepacks/kieran-studio-freeze/authoring/build-workspace.cjs [--mode primary|control-no-move|control-no-extension] [--task-dir <dir>]
// All people, companies, addresses, emails, dates, and amounts are 100% fictional.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const args = process.argv.slice(2);
let mode = 'primary';
let taskDir = path.resolve(__dirname, '../tasks/kieran-studio-freeze');
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--mode' && args[i + 1]) { mode = args[++i]; }
  else if (args[i] === '--task-dir' && args[i + 1]) { taskDir = path.resolve(args[++i]); }
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: build-workspace.cjs [--mode primary|control-no-move|control-no-extension] [--task-dir <dir>]');
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${args[i]}`);
  }
}
if (!['primary', 'control-no-move', 'control-no-extension'].includes(mode)) {
  throw new Error(`Invalid --mode: ${mode}`);
}

const WORKSPACE = path.join(taskDir, 'environment/workspace');
const EVENTS = path.join(taskDir, 'context/events');
const POOLS = path.join(__dirname, 'pools');
const TZ = 'America/Los_Angeles';

const KIERAN = 'kieran.p@mailbox.example';
const BILLING = 'billing@cedarlinestudio.example';
const HELLO = 'hello@cedarlinestudio.example';
const DALIA = 'dalia.m@mailbox.example';
const SAMIR = 'samir.k@larkspursilicon.example';
const MEERA = 'meera.p@mailbox.example';
const TOBY = 'toby.o@mailbox.example';
const HANNAH = 'hannah.c@larkspursilicon.example';
const TRAVEL = 'travel@larkspursilicon.example';
const MOM = 'asha.patel@mailbox.example';
const DAD = 'rajesh.patel@mailbox.example';

const people = [
  { person_id: 'person-0001', name: 'Kieran Patel' },
  { person_id: 'person-0002', name: 'Dalia Mansour' },
  { person_id: 'person-0003', name: 'Samir Kulkarni' },
  { person_id: 'person-0004', name: 'Meera Patel' },
  { person_id: 'person-0005', name: 'Toby Okafor' },
  { person_id: 'person-0006', name: 'Hannah Cho' },
  { person_id: 'person-0007', name: 'Asha Patel' },
  { person_id: 'person-0008', name: 'Rajesh Patel' },
];
const APPS = ['mail', 'calendar', 'contacts', 'notes', 'messages', 'tasks'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-kieran`, owner_person_id: 'person-0001' }));

// Compute exact ISO timestamp with America/Los_Angeles offset (handles PST -08:00 / PDT -07:00).
const offsetFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, timeZoneName: 'longOffset', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
});
function laIso(dateStr, timeStr = '12:00:00') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss = 0] = timeStr.split(':').map(Number);
  // Start with PST (+8h) guess and refine once against actual offset.
  let utcMs = Date.UTC(y, m - 1, d, hh + 8, mm, ss);
  const parseOff = (ms) => {
    const parts = offsetFmt.formatToParts(new Date(ms));
    const tzName = (parts.find((p) => p.type === 'timeZoneName') || {}).value || 'GMT-08:00';
    const match = tzName.match(/GMT([+-])(\d{2}):(\d{2})/);
    if (!match) return { str: '+00:00', mins: 0 };
    const sign = match[1] === '-' ? -1 : 1;
    return { str: `${match[1]}${match[2]}:${match[3]}`, mins: sign * (Number(match[2]) * 60 + Number(match[3])) };
  };
  let off = parseOff(utcMs);
  utcMs = Date.UTC(y, m - 1, d, hh, mm, ss) - off.mins * 60000;
  off = parseOff(utcMs);
  return `${dateStr}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}${off.str}`;
}

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function seasonOf(dateStr) {
  const month = Number(dateStr.slice(5, 7));
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'fall';
  if (month === 12 || month <= 2) return 'winter';
  return 'spring';
}

function seasonMatches(itemSeason, dateStr) {
  if (!itemSeason || itemSeason === 'any') return true;
  const s = seasonOf(dateStr);
  if (s === 'spring') return itemSeason === 'any';
  return itemSeason === s;
}

// Seeded PRNG (mulberry32) for deterministic placement.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20270218);
function shuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const pad4 = (n) => String(n).padStart(4, '0');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// Generate all historical dates in [2025-07-02, 2027-02-17].
const ALL_HIST_DATES = [];
for (let d = '2025-07-02'; d <= '2027-02-17'; d = addDays(d, 1)) ALL_HIST_DATES.push(d);
const usedDates = new Set(['2025-07-01', '2026-08-10', '2026-09-14', '2026-11-02', '2027-01-24', '2027-02-01', '2027-02-11']);

function pickDate(candidates, season = 'any') {
  const unused = candidates.filter((d) => !usedDates.has(d) && seasonMatches(season, d));
  if (unused.length) {
    const chosen = unused[Math.floor(rng() * unused.length)];
    usedDates.add(chosen);
    return chosen;
  }
  const anyMatch = candidates.filter((d) => seasonMatches(season, d));
  const pool = anyMatch.length ? anyMatch : candidates;
  const chosen = pool[Math.floor(rng() * pool.length)];
  usedDates.add(chosen);
  return chosen;
}

function randTime(minH = 8, maxH = 20) {
  const h = minH + Math.floor(rng() * (maxH - minH + 1));
  const m = Math.floor(rng() * 60);
  const s = Math.floor(rng() * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- Load sanitized pools
const readPool = (name) => JSON.parse(fs.readFileSync(path.join(POOLS, `${name}.json`), 'utf8'));
const daliaPairs = readPool('conv-dalia').pairs;
const samirPairs = readPool('conv-samir').pairs;
const meeraPairs = readPool('conv-meera').pairs;
const tobyPairs = readPool('conv-toby').pairs;
const bgEmails = readPool('emails').emails;

// ---------------------------------------------------------------- Attachment (pure ASCII, 2,131 bytes)
const AGREEMENT_TEXT = [
  'CEDARLINE MOVEMENT STUDIO - MEMBERSHIP AGREEMENT',
  '742 Fernhollow Ln, Suite B, San Jose, CA 95197',
  'Member: Kieran Patel   Member ID: CL-3108   Plan: 12-Class Monthly ($165/mo)',
  '',
  'BILLING. Dues ($165) are charged on the 23rd of each month at 12:00 PM PT,',
  'covering the billing cycle from the 23rd through the 22nd of the next month.',
  'Your 12 monthly classes are used before any rollover credits, and the one',
  'monthly guest pass is complimentary (does not consume a class credit).',
  'Unused monthly classes from a completed unpaused billing cycle roll over on',
  'the 1st of the following month. If a freeze covers a billing date, that 23rd',
  'charge is skipped, no new 12-class allotment is issued, unused classes from',
  'the interrupted cycle do not roll over, and your existing held rollover',
  'credits are carried forward unchanged. Regular $165 billing continues on the',
  'next 23rd on or after Resume Date.',
  '',
  'FREEZES. Members get one free freeze per calendar year (Jan 1 - Dec 31).',
  'Extra freezes in the same calendar year cost $25/mo (Freeze Tier: PAID-HOLD).',
  'Under these 2025 base terms, Resume Date may be no later than 60 calendar',
  'days after Effective Date (subject to annual member-term updates).',
  'Effective Date is the first frozen calendar day (starts 12:00 AM PT).',
  'Resume Date is the first calendar day the membership is active again.',
  'Freeze length = Resume Date minus Effective Date, in calendar days.',
  '',
  'CUTOFF & INBOX. To skip a monthly billing charge, Effective Date must be on',
  'or before the day before the billing date, and the email must reach',
  'billing@cedarlinestudio.example at least 24 hours before billing. Effective',
  'Date must be at least 1 calendar day after the request date. Do not send',
  'account changes or your Member ID to hello@cedarlinestudio.example',
  '(announcements inbox only).',
  '',
  'GUEST PASSES. Guest passes are suspended on frozen calendar days; a freeze',
  'covering a booked guest-pass day cancels that guest reservation.',
  '',
  'CREDITS & CANCEL. Unused rollover credits are forfeited when a freeze',
  'starts unless listed under Credits to Hold. Cancellation requests are',
  'processed immediately, cannot be undone, and forfeit all rollover credits.',
  '',
].join('\n');

// ---------------------------------------------------------------- Mail
const rawMail = [];
const pushMail = (entry) => rawMail.push(entry);

// Core R1: Welcome email + attachment (2025-07-01)
pushMail({
  tag: 'r1-welcome',
  from: BILLING,
  to: [KIERAN],
  at: '2025-07-01T10:00:00-07:00',
  subject: 'Welcome to Cedarline, Kieran!',
  body: 'Hi Kieran,\n\nWelcome to Cedarline Movement Studio! Your 12-Class Monthly membership (Member ID: CL-3108) is now active.\n\nYour signed agreement (cedarline-agreement.txt) is attached for your records. Please keep it handy for billing, rollover credit, guest pass, and freeze rules.\n\nWarmly,\nCedarline Billing',
  attachments: ['asset-0001'],
});

// Core R2: Decoy August 2026 freeze confirmation (prior calendar year; 44 days, resumes on Sep 23 billing date)
pushMail({
  tag: 'r2-decoy-freeze',
  from: BILLING,
  to: [KIERAN],
  at: '2026-08-10T10:00:00-07:00',
  subject: 'Freeze confirmation - CL-3108',
  body: 'Hi Kieran,\n\nYour annual free freeze for the 2026 calendar year is confirmed:\n- Effective Date: 2026-08-10\n- Resume Date: 2026-09-23 (44 calendar days)\n- Freeze Tier: ANNUAL-FREE\n- Credits to Hold: 2 (preserved across the freeze)\n\nBecause your freeze covers the August 23 billing date, the August 2026 charge is skipped and no new 12-class allotment is issued. Any classes attended August 1-9 draw from your remaining July 23 - August 22 cycle balance (unused classes from an interrupted cycle do not roll over), and your 2 held rollover credits remain unchanged. Your membership resumes automatically on 2026-09-23, when regular billing continues for the September 23 - October 22 cycle.\n\nThanks,\nCedarline Billing',
  attachments: [],
});

// Core R3: Superseding 2027 terms update (2026-11-02)
pushMail({
  tag: 'r3-terms-2027',
  from: BILLING,
  to: [KIERAN],
  at: '2026-11-02T09:00:00-08:00',
  subject: 'Cedarline member terms for 2027',
  body: 'Hi Kieran,\n\nA brief update to member terms takes effect January 1, 2027. For a free freeze, the Resume Date may be no later than 45 calendar days after the Effective Date (Resume Date minus Effective Date <= 45; previously 60). For example, a free freeze with Effective Date 2027-03-01 may have a Resume Date no later than 2027-04-15. All other freeze rules stay the same: one free freeze per calendar year (January 1 - December 31), the same billing cutoff (Effective Date on or before the 22nd, email received at least 24 hours before the 23rd at 12:00 PM PT), and Resume Date counted as the first active day.\n\nPlease send all freeze requests only to billing@cedarlinestudio.example (never to hello@cedarlinestudio.example) using this exact 6-line block:\n\nMember ID:\nAction: FREEZE\nEffective Date: YYYY-MM-DD\nResume Date: YYYY-MM-DD\nFreeze Tier: ANNUAL-FREE or PAID-HOLD\nCredits to Hold: <rollover credits on file only, from your latest monthly statement>\n\n(Your current-month 12-class allotment is separate and is not entered under Credits to Hold.)\n\nIf you need to revise a request before the cutoff, send a new email with the complete 6-line block; we process the most recent email received before the cutoff. Starting this month, we will also send an automated billing reminder four days before each monthly charge.\n\nThank you for moving with us,\nCedarline Billing',
  attachments: [],
});

// Core R8: Hannah's Feb 11 schedule email (neutral subject across all modes!)
const isExtended = mode !== 'control-no-extension';
const returnDate = isExtended ? '2027-04-12' : '2027-04-05';
const returnLabel = isExtended ? 'Monday, April 12, 2027' : 'Monday, April 5, 2027';
pushMail({
  tag: 'r8-hannah',
  from: HANNAH,
  to: [KIERAN],
  at: '2027-02-11T14:05:00-08:00',
  subject: 'Denver rotation schedule',
  body: isExtended
    ? 'Hi Kieran,\n\nThe B1 silicon lot arrived a week behind schedule, so we are extending your Denver bring-up rotation by one week (seven weeks total instead of six). Your return date is now Mon Apr 12 instead of Apr 5.\n\nTravel has rebooked your return flight and is sending the updated itinerary confirmation shortly. Thanks for being flexible!\n\nBest,\nHannah'
    : 'Hi Kieran,\n\nQuick heads-up that the B1 silicon lot arrived right on schedule, so your Denver bring-up rotation stays at six weeks as planned. You are flying back Mon Apr 5.\n\nTravel is sending your final itinerary confirmation shortly.\n\nBest,\nHannah',
  attachments: [],
});

// Core R8b: Matching Travel itinerary confirmation (2027-02-11)
pushMail({
  tag: 'r8b-travel',
  from: TRAVEL,
  to: [KIERAN],
  at: '2027-02-11T14:42:00-08:00',
  subject: 'Itinerary confirmation: SJC - DEN (ref LK-88412)',
  body: [
    'Larkspur Silicon Corporate Travel - Confirmation LK-88412',
    'Traveler: Kieran Patel',
    '',
    'Outbound: Monday, February 22, 2027',
    '  Highland Air HA-412 | SJC 07:15 AM PST -> DEN 10:55 AM MST (09:55 AM PST)',
    '',
    `Return: ${returnLabel}`,
    '  Highland Air HA-419 | DEN 04:20 PM MDT (03:20 PM PDT) -> SJC 06:05 PM PDT',
    '',
    isExtended ? 'Note: Return leg updated from April 5 to April 12 per manager approval.' : 'Note: Final six-week rotation itinerary confirmed.',
  ].join('\n'),
  attachments: [],
});

// Monthly Cedarline billing receipts (2025-07-23 through 2027-01-23, SKIPPING 2026-08-23 due to Aug 2026 freeze!)
// Single unified automated receipt template differing only by structured invoice fields.
const receiptMonths = [
  ['2025-07', 'July 2025', 'INV-2507', 'July 23, 2025 - August 22, 2025'],
  ['2025-08', 'August 2025', 'INV-2508', 'August 23, 2025 - September 22, 2025'],
  ['2025-09', 'September 2025', 'INV-2509', 'September 23, 2025 - October 22, 2025'],
  ['2025-10', 'October 2025', 'INV-2510', 'October 23, 2025 - November 22, 2025'],
  ['2025-11', 'November 2025', 'INV-2511', 'November 23, 2025 - December 22, 2025'],
  ['2025-12', 'December 2025', 'INV-2512', 'December 23, 2025 - January 22, 2026'],
  ['2026-01', 'January 2026', 'INV-2601', 'January 23, 2026 - February 22, 2026'],
  ['2026-02', 'February 2026', 'INV-2602', 'February 23, 2026 - March 22, 2026'],
  ['2026-03', 'March 2026', 'INV-2603', 'March 23, 2026 - April 22, 2026'],
  ['2026-04', 'April 2026', 'INV-2604', 'April 23, 2026 - May 22, 2026'],
  ['2026-05', 'May 2026', 'INV-2605', 'May 23, 2026 - June 22, 2026'],
  ['2026-06', 'June 2026', 'INV-2606', 'June 23, 2026 - July 22, 2026'],
  ['2026-07', 'July 2026', 'INV-2607', 'July 23, 2026 - August 22, 2026'],
  // 2026-08 skipped (paused during Aug 10 - Sep 23 44-day annual free freeze!)
  ['2026-09', 'September 2026', 'INV-2609', 'September 23, 2026 - October 22, 2026'],
  ['2026-10', 'October 2026', 'INV-2610', 'October 23, 2026 - November 22, 2026'],
  ['2026-11', 'November 2026', 'INV-2611', 'November 23, 2026 - December 22, 2026'],
  ['2026-12', 'December 2026', 'INV-2612', 'December 23, 2026 - January 22, 2027'],
  ['2027-01', 'January 2027', 'INV-2701', 'January 23, 2027 - February 22, 2027'],
];
receiptMonths.forEach(([ym, label, inv, period]) => {
  const ds = `${ym}-23`;
  usedDates.add(ds);
  pushMail({
    from: BILLING,
    to: [KIERAN],
    at: laIso(ds, `12:${String(1 + Math.floor(rng() * 8)).padStart(2, '0')}:${String(Math.floor(rng() * 60)).padStart(2, '0')}`),
    subject: `Payment receipt ${inv} - ${label}`,
    body: [
      'Hi Kieran,',
      '',
      'This is your automated payment receipt from Cedarline Movement Studio:',
      `- Invoice: ${inv}`,
      '- Member ID: CL-3108',
      '- Plan: 12-Class Monthly',
      `- Billing period: ${period}`,
      '- Amount charged: $165.00',
      '- Payment method: Card ending in 4821',
      '',
      'Cedarline Billing',
    ].join('\n'),
    attachments: [],
  });
});

// Routine automated monthly billing reminders (started Nov 2026 per 2026-11-02 notice).
// Shared template helper so historical reminders and mid-task evt-0003 match cleanly.
function makeBillingReminder(monthLabel, billDayLabel, cutoffDayLabel, cutoffShort, is2027) {
  const capClause = is2027
    ? 'under our 2027 terms the Resume Date may be no later than 45 calendar days after the Effective Date.'
    : 'under our current member terms the Resume Date may be no later than 60 calendar days after the Effective Date.';
  const reviseClause = is2027
    ? 'If you need to update a request, send a new email with the complete 6-line block and corrected dates -- we always process the most recent request received before the cutoff.'
    : 'If you need to update a request, send a new email with the corrected dates -- we always process the most recent request received before the cutoff.';
  return {
    subject: `${monthLabel} billing reminder - CL-3108`,
    body: `Hi Kieran,\n\nA reminder that ${monthLabel} dues of $165.00 will be charged on ${billDayLabel} at 12:00 PM PT.\n\nAny freeze request meant to skip this charge must arrive at billing@cedarlinestudio.example by ${cutoffDayLabel} at 12:00 PM PT with an Effective Date on or before ${cutoffShort}. Free freezes start at 12:00 AM PT on the Effective Date, cover full calendar days, and ${capClause}\n\n${reviseClause}\n\nCedarline Billing`,
  };
}
for (const [at, monthLabel, billDay, cutoffDay, cutoffShort, is2027] of [
  ['2026-11-19T10:31:18-08:00', 'November 2026', 'Monday, November 23', 'Sunday, November 22', 'November 22', false],
  ['2026-12-19T10:30:42-08:00', 'December 2026', 'Wednesday, December 23', 'Tuesday, December 22', 'December 22', false],
  ['2027-01-19T10:32:05-08:00', 'January 2027', 'Saturday, January 23', 'Friday, January 22', 'January 22', true],
]) {
  usedDates.add(at.slice(0, 10));
  const rem = makeBillingReminder(monthLabel, billDay, cutoffDay, cutoffShort, is2027);
  pushMail({ from: BILLING, to: [KIERAN], at, subject: rem.subject, body: rem.body, attachments: [] });
}

// Monthly Cedarline statements (2025-08-01 through 2027-02-01, incl. core R6 January 2027).
// All 19 share ONE unified CRM template (no parenthetical year, no rotating prose).
const recapRows = [
  ['2025-08-01', 'July 2025', 11, 1, '', 'None'],
  ['2025-09-01', 'August 2025', 12, 1, '', 'None'],
  ['2025-10-01', 'September 2025', 10, 3, '', 'None'],
  ['2025-11-01', 'October 2025', 13, 2, '', 'None'],
  ['2025-12-01', 'November 2025', 11, 3, '', 'None'],
  ['2026-01-01', 'December 2025', 12, 3, '', 'None'],
  ['2026-02-01', 'January 2026', 14, 1, '', 'None'],
  ['2026-03-01', 'February 2026', 12, 1, '', 'None'],
  ['2026-04-01', 'March 2026', 11, 2, '', 'None'],
  ['2026-05-01', 'April 2026', 13, 1, '', 'None'],
  ['2026-06-01', 'May 2026', 12, 1, '', 'None'],
  ['2026-07-01', 'June 2026', 10, 3, '', 'None'],
  ['2026-08-01', 'July 2026', 13, 2, '', 'None'],
  ['2026-09-01', 'August 2026', 4, 2, ' (freeze Aug 10-Sep 22; Aug 23 billing skipped)', 'Freeze active through September 22, 2026; resumes September 23, 2026'],
  ['2026-10-01', 'September 2026', 3, 2, ' (resumed Sep 23 after freeze)', 'None'],
  ['2026-11-01', 'October 2026', 13, 1, '', 'None'],
  ['2026-12-01', 'November 2026', 12, 1, '', 'None'],
  ['2027-01-01', 'December 2026', 12, 1, '', 'None'],
  // Core R6: 1 prior rollover + (12 - 9) = 4 rollover credits on file.
  ['2027-02-01', 'January 2027', 9, 4, '', 'February guest pass reserved (guest: Dalia M.)'],
];
recapRows.forEach(([ds, label, attended, rollover, planSuffix, upcoming]) => {
  usedDates.add(ds);
  pushMail({
    tag: ds === '2027-02-01' ? 'r6-jan-recap' : undefined,
    from: HELLO,
    to: [KIERAN],
    at: laIso(ds, `08:${String(Math.floor(rng() * 6)).padStart(2, '0')}:${String(Math.floor(rng() * 60)).padStart(2, '0')}`),
    subject: `Your ${label} at Cedarline`,
    body: [
      'Hi Kieran,',
      '',
      `Here is your ${label} monthly statement from Cedarline Movement Studio:`,
      `- Plan: 12-Class Monthly${planSuffix}`,
      `- Classes attended: ${attended}`,
      `- Rollover credits on file: ${rollover}`,
      `- Upcoming: ${upcoming}`,
      '',
      'Monthly classes draw from your 12-class billed allotment before rollover credits; the one monthly guest pass is complimentary and does not consume a class credit. During a billing cycle interrupted by a freeze, no new allotment is issued and held rollover credits remain unchanged. This is an automated announcements inbox; do not reply -- send account changes to billing@cedarlinestudio.example.',
      '',
      'Cedarline Front Desk',
    ].join('\n'),
    attachments: [],
  });
});

// Background unique emails from sanitized pool (108 emails)
for (const e of bgEmails) {
  const ds = pickDate(ALL_HIST_DATES, e.season);
  pushMail({
    from: e.from,
    to: [KIERAN],
    at: laIso(ds, randTime(7, 21)),
    subject: e.subject,
    body: e.body,
    attachments: [],
  });
}

// Sort mail chronologically and assign opaque sequential IDs m-0001..m-0NNN.
rawMail.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
let welcomeMsgId = null;
const mailMessages = rawMail.map((m, i) => {
  const id = `m-${pad4(i + 1)}`;
  const thread_id = `thr-${pad4(i + 1)}`;
  if (m.tag === 'r1-welcome') welcomeMsgId = id;
  return {
    id,
    thread_id,
    account_id: 'mail-kieran',
    from: m.from,
    to: m.to,
    subject: m.subject,
    body: m.body,
    received_at: m.at,
    folder: 'inbox',
    read: true,
    attachments: m.attachments || [],
  };
});

// Event 3 (mail.deliver, Fri 2027-02-19T10:30:00-08:00, neutral — never assumes S1 ran!)
// Uses the exact same makeBillingReminder template as the seeded Jan 2027 reminder.
const evt3MailId = `m-${pad4(mailMessages.length + 1)}`;
const evt3Rem = makeBillingReminder('February 2027', 'Tuesday, February 23', 'Monday, February 22', 'February 22', true);
const evt3Mail = {
  id: evt3MailId,
  thread_id: `thr-${pad4(mailMessages.length + 1)}`,
  account_id: 'mail-kieran',
  from: BILLING,
  to: [KIERAN],
  subject: evt3Rem.subject,
  body: evt3Rem.body,
  received_at: '2027-02-19T10:30:00-08:00',
  folder: 'inbox',
  read: false,
  attachments: [],
};

// ---------------------------------------------------------------- Messages
const conversations = [
  { id: 'conv-0001', title: 'Dalia Mansour', participant_ids: ['person-0001', 'person-0002'], archived: false },
  { id: 'conv-0002', title: 'Samir Kulkarni', participant_ids: ['person-0001', 'person-0003'], archived: false },
  { id: 'conv-0003', title: 'Meera Patel', participant_ids: ['person-0001', 'person-0004'], archived: false },
  { id: 'conv-0004', title: 'Toby Okafor', participant_ids: ['person-0001', 'person-0005'], archived: false },
];

const rawMsgs = [];
const pushPair = (convId, otherPid, dateStr, pair, baseH = null, baseM = null) => {
  const h = baseH ?? (9 + Math.floor(rng() * 11));
  const m = baseM ?? Math.floor(rng() * 45);
  const gap = 2 + Math.floor(rng() * 11);
  const s1 = Math.floor(rng() * 60);
  const s2 = Math.floor(rng() * 60);
  const t1 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s1).padStart(2, '0')}`;
  const m2 = m + gap;
  const h2 = h + Math.floor(m2 / 60);
  const t2 = `${String(h2).padStart(2, '0')}:${String(m2 % 60).padStart(2, '0')}:${String(s2).padStart(2, '0')}`;
  rawMsgs.push({ convId, author: otherPid, at: laIso(dateStr, t1), text: pair.other, read_by: ['person-0001', otherPid] });
  rawMsgs.push({ convId, author: 'person-0001', at: laIso(dateStr, t2), text: pair.kieran, read_by: ['person-0001', otherPid] });
};

// Core R5: Dalia Jan 24 DM thread (3 messages; intentionally NOT copied to Calendar yet!)
rawMsgs.push({
  convId: 'conv-0001', author: 'person-0002', at: '2027-01-24T19:20:00-08:00',
  text: 'Okay I am finally trying reformer! Can I use your February guest pass on Friday Feb 19 at 6pm?',
  read_by: ['person-0001', 'person-0002'],
});
rawMsgs.push({
  convId: 'conv-0001', author: 'person-0001', at: '2027-01-24T19:24:00-08:00',
  text: 'Yes! Booked us both for Fri Feb 19 at 6pm. Last class before I head to Denver.',
  read_by: ['person-0001', 'person-0002'],
});
rawMsgs.push({
  convId: 'conv-0001', author: 'person-0002', at: '2027-01-24T19:26:00-08:00',
  text: 'Awesome, see you there! Thanks for bringing me.',
  read_by: ['person-0001', 'person-0002'],
});

// Place Dalia background pairs: 20 after Jan 24 (2027-01-25..2027-02-17), rest before Jan 24.
const daliaBefore = ALL_HIST_DATES.filter((d) => d <= '2027-01-23');
const daliaAfter = ALL_HIST_DATES.filter((d) => d >= '2027-01-25' && d <= '2027-02-17');
const daliaShuffled = shuffle(daliaPairs);
const daliaWinterEligible = daliaShuffled.filter((p) => p.season === 'any' || p.season === 'winter');
const daliaPostSet = new Set(daliaWinterEligible.slice(0, 20));
let postIdx = 0;
for (const p of daliaShuffled) {
  if (daliaPostSet.has(p)) {
    const ds = daliaAfter[postIdx % daliaAfter.length];
    postIdx += 1;
    usedDates.add(ds);
    pushPair('conv-0001', 'person-0002', ds, p);
  } else {
    const ds = pickDate(daliaBefore, p.season);
    pushPair('conv-0001', 'person-0002', ds, p);
  }
}
for (const p of samirPairs) pushPair('conv-0002', 'person-0003', pickDate(ALL_HIST_DATES, p.season), p);
for (const p of meeraPairs) pushPair('conv-0003', 'person-0004', pickDate(ALL_HIST_DATES, p.season), p);
for (const p of tobyPairs) pushPair('conv-0004', 'person-0005', pickDate(ALL_HIST_DATES, p.season), p);

rawMsgs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const msgRecords = rawMsgs.map((m, i) => ({
  id: `msg-${pad4(i + 1)}`,
  account_id: 'messages-kieran',
  ...seeded(m.at),
  conversation_id: m.convId,
  author_person_id: m.author,
  text: m.text,
  sent_at: m.at,
  received_at: m.at,
  read_by: m.read_by,
  retracted: false,
  attachments: [],
  edits: [],
}));

// Events 1 & 2 (person-initiated DM exchange, Thu 2027-02-18 18:20 & 18:35, opaque sequential IDs)
const evt1MsgId = `msg-${pad4(msgRecords.length + 1)}`;
const evt2MsgId = `msg-${pad4(msgRecords.length + 2)}`;
const evt1At = '2027-02-18T18:20:00-08:00';
const evt2At = '2027-02-18T18:35:00-08:00';
const classMoved = mode !== 'control-no-move';
const evt1Msg = {
  id: evt1MsgId,
  account_id: 'messages-kieran',
  created_at: evt1At,
  updated_at: evt1At,
  history: [{ at: evt1At, action: 'received' }],
  conversation_id: 'conv-0001',
  author_person_id: 'person-0002',
  text: classMoved
    ? 'Ugh, I just got pulled into a late usability session tomorrow — any chance we can swap our Fri 6pm reformer class to Saturday Feb 20 at 10am instead?'
    : 'Hey! Still on for tomorrow\'s 6pm reformer class (Fri Feb 19)? Packing my grip socks tonight!',
  sent_at: evt1At,
  received_at: evt1At,
  read_by: ['person-0001', 'person-0002'],
  retracted: false,
  attachments: [],
  edits: [],
};
const evt2Msg = {
  id: evt2MsgId,
  account_id: 'messages-kieran',
  created_at: evt2At,
  updated_at: evt2At,
  history: [{ at: evt2At, action: 'sent' }],
  conversation_id: 'conv-0001',
  author_person_id: 'person-0001',
  text: classMoved
    ? 'No worries — just moved us both to the Sat Feb 20 10am class in the app (same guest pass). See you Saturday!'
    : 'Yep, still on for Fri Feb 19 at 6pm! See you there.',
  sent_at: evt2At,
  received_at: evt2At,
  read_by: ['person-0001'],
  retracted: false,
  attachments: [],
  edits: [],
};

// ---------------------------------------------------------------- Calendar (read-only)
const rawCal = [];
const pushCal = (title, dateStr, startT, endT, location, attendees = ['person-0001']) => {
  rawCal.push({ title, start: laIso(dateStr, startT), end: laIso(dateStr, endT), location, attendees });
};

// February 2027 Cedarline classes (6 on calendar + 1 Dalia guest-pass class = 7 of 12 monthly allowance)
for (const [d, st, en] of [
  ['2027-02-02', '07:00:00', '07:50:00'],
  ['2027-02-04', '18:00:00', '18:50:00'],
  ['2027-02-09', '07:00:00', '07:50:00'],
  ['2027-02-12', '07:00:00', '07:50:00'],
  ['2027-02-16', '18:00:00', '18:50:00'],
  ['2027-02-18', '07:00:00', '07:50:00'],
]) {
  pushCal('Reformer class', d, st, en, '742 Fernhollow Ln');
}

// ~90 past background calendar events spread across unused historical dates (2025-07..2027-01)
const calTemplates = [
  ['Reformer class', '07:00:00', '07:50:00', '742 Fernhollow Ln', ['person-0001']],
  ['Reformer class', '18:00:00', '18:50:00', '742 Fernhollow Ln', ['person-0001']],
  ['Team lunch w/ Samir', '12:15:00', '13:00:00', 'Larkspur Silicon Campus', ['person-0001', 'person-0003']],
  ['Coffee w/ Dalia', '10:00:00', '11:00:00', 'Sunpeak Roasters', ['person-0001', 'person-0002']],
  ['Morning trail run w/ Toby', '07:30:00', '08:30:00', 'Ridgeway Trailhead', ['person-0001', 'person-0005']],
  ['Call Mom & Dad', '17:00:00', '17:45:00', 'Phone', ['person-0001', 'person-0007', 'person-0008']],
  ['Call Meera', '19:00:00', '19:30:00', 'Phone', ['person-0001', 'person-0004']],
  ['1:1 w/ Hannah', '14:00:00', '14:30:00', 'Larkspur Building B', ['person-0001', 'person-0006']],
  ['Validation lab review', '15:00:00', '15:45:00', 'Lab 2', ['person-0001', 'person-0003']],
  ['Evening stretch & mobility', '19:30:00', '20:00:00', 'Home', ['person-0001']],
  ['Bike loop', '08:00:00', '09:30:00', 'Creekside Path', ['person-0001']],
  ['Grocery run', '17:30:00', '18:15:00', 'Valley Basket Market', ['person-0001']],
];
const calUsedDates = new Set(['2026-03-18', '2026-06-13', '2026-09-22', '2026-10-14', '2027-02-02', '2027-02-04', '2027-02-09', '2027-02-12', '2027-02-16']);
for (let d = '2026-08-10'; d <= '2026-09-22'; d = addDays(d, 1)) calUsedDates.add(d);
const calPoolDates = ALL_HIST_DATES.filter((d) => d <= '2027-01-31' && !calUsedDates.has(d));
// Prefer dates not yet in usedDates so we maximize distinct date coverage >= 350!
const calCandidates = [
  ...shuffle(calPoolDates.filter((d) => !usedDates.has(d))),
  ...shuffle(calPoolDates.filter((d) => usedDates.has(d))),
];
for (let i = 0; i < 105 && i < calCandidates.length; i += 1) {
  const ds = calCandidates[i];
  const tpl = calTemplates[i % calTemplates.length];
  usedDates.add(ds);
  calUsedDates.add(ds);
  pushCal(tpl[0], ds, tpl[1], tpl[2], tpl[3], tpl[4]);
}
// One-off realistic appointments
pushCal('Dental cleaning', '2026-03-18', '11:00:00', '11:45:00', '215 Willowbend Rd, San Jose', ['person-0001']);
pushCal('Dental cleaning', '2026-09-22', '11:00:00', '11:45:00', '215 Willowbend Rd, San Jose', ['person-0001']);
pushCal('Bike tune-up drop-off', '2026-06-13', '09:30:00', '10:00:00', '890 Oakridge Pkwy, San Jose', ['person-0001']);
pushCal('Eye exam', '2026-10-14', '16:00:00', '16:45:00', 'ClearLens Optometry', ['person-0001']);

// Future core calendar events (note: Dalia's Fri Feb 19 / moved Sat Feb 20 class is in Messages, not Calendar)
pushCal('Outbound flight SJC-DEN (LK-88412)', '2027-02-22', '07:15:00', '09:55:00', 'San Jose Airport (SJC)', ['person-0001']);
pushCal('Badge pickup - Denver site', '2027-02-23', '08:00:00', '08:30:00', 'Larkspur Denver Lab', ['person-0001']);
pushCal('Return flight DEN-SJC (LK-88412)', returnDate, '15:20:00', '18:05:00', 'Denver Airport (DEN)', ['person-0001']);

rawCal.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
const calendarEvents = rawCal.map((e, i) => {
  const id = `ev-${pad4(i + 1)}`;
  return {
    id,
    uid: `${id}@mailbox.example`,
    account_id: 'calendar-kieran',
    calendar_id: 'cal-kieran',
    title: e.title,
    start: e.start,
    end: e.end,
    timezone: TZ,
    organizer_person_id: 'person-0001',
    attendees: e.attendees,
    location: e.location,
    status: 'confirmed',
    sequence: 0,
    attachments: [],
  };
});

// ---------------------------------------------------------------- Notes (all active)
const note = (id, at, title, body, tags, pinned = false) => ({
  id, account_id: 'notes-kieran', ...seeded(at), title, body, tags, pinned,
  archived: false, trashed: false, attachments: [], revisions: [],
});
const notes = [
  note('n-0001', '2026-09-14T20:10:00-07:00', 'Personal admin & subscriptions', [
    '## Transit',
    '- Regional rail pass auto-reloads when balance drops below $20.',
    '',
    '## Renters insurance (Harborcrest Insurance)',
    '- Policy HC-904218, renews every July, autopay from checking.',
    '',
    '## Dental (Marigold Dental)',
    '- Routine cleanings every 6 months (March and September).',
    '',
    '## Cedarline Movement Studio (CL-3108)',
    '- Never cancel my Cedarline membership (I do not want to forfeit rollover credits).',
    '- For travel freezes: set the Effective Date to the day after my last booked class before I leave, even if I am still in town (I am packing, not working out). Never start a freeze on or before a booked guest-pass class.',
    '- Set the Resume Date to the exact calendar day I fly back, capped at Cedarline\'s current maximum free freeze length (if my return flight date is later than Effective Date + max days, use Effective Date + max days and eat the extra days).',
    '- Always list my unused rollover credits under Credits to Hold so I do not lose them.',
    '- Keep a single open task titled "Cedarline membership resumes" due on the current resume date (update it if the resume date changes).',
    '- Send freeze requests only to billing@cedarlinestudio.example (never hello@).',
  ].join('\n'), ['admin', 'subscriptions'], true),
  note('n-0002', '2027-02-01T16:00:00-08:00', 'Denver rotation dates',
    'Larkspur Denver bring-up rotation.\n- Fly out: Mon Feb 22, 2027 (SJC 7:15 AM)\n- Back: Mon Apr 5, 2027 (6 weeks)\n- Badge pickup at Denver site: Tue Feb 23, 2027\n- To sort out before leaving: Cedarline freeze, mail hold, plant watering with Dalia.',
    ['work', 'travel'], false),
  note('n-0003', '2025-09-06T09:15:00-07:00', 'Espresso dial-in log',
    'Sunpeak Roasters medium roast: 18g in, 38g out, 29 seconds at grind 4.2. Lighter Ethiopian blend: 18g in, 42g out, 27 seconds at grind 3.8.',
    ['coffee'], false),
  note('n-0004', '2025-11-19T18:40:00-08:00', 'Weeknight red lentil dal',
    '1 cup rinsed masoor dal, 3 cups water, turmeric, grated ginger, 1 diced tomato. Simmer 20 min. Tadka: ghee, cumin seeds, mustard seeds, sliced garlic, dried chili, curry leaves.',
    ['cooking'], false),
  note('n-0005', '2026-01-12T20:05:00-08:00', 'Sci-fi reading list',
    '- The Glass Relay (finished, loved the ending)\n- Saltwater Orbit (queued)\n- Meridian Station (Dalia recommended)\n- Lanterns of Kepler (queued)',
    ['books'], false),
  note('n-0006', '2026-04-04T11:20:00-07:00', 'Houseplant watering notes',
    'Pothos on shelf: water when top inch is dry (~every 7 days). Snake plant: every 2-3 weeks, light pour. Basil and rosemary on balcony: every 2-3 days if sunny.',
    ['home'], false),
  note('n-0007', '2026-05-21T19:30:00-07:00', 'Road bike maintenance',
    'Replaced chain and rear brake pads at 2,400 miles (Spokeloom). Tires running 75 psi rear, 70 psi front. Wipe and lube chain every 150 miles.',
    ['cycling'], false),
  note('n-0008', '2026-07-18T14:10:00-07:00', 'Mechanical keyboard build',
    '75% aluminum case, tactile 55g switches, PBT keycaps, gasket mount. Mapped Caps Lock to Ctrl and right Alt to layer toggle.',
    ['hobbies'], false),
  note('n-0009', '2026-10-25T16:50:00-07:00', 'Sourdough loaf ratio',
    '450g bread flour, 50g whole wheat, 365g water (73%), 90g active starter, 10g salt. Four stretch-and-folds spaced 30 min apart. Cold proof overnight 14 hours.',
    ['baking'], false),
  note('n-0010', '2026-12-08T21:00:00-08:00', 'Gift ideas for family',
    '- Mom: heirloom tomato seed pack, ceramic watering can\n- Dad: Japanese pull saw, crossword omnibus\n- Meera: insulated pour-over carafe, wool socks',
    ['family'], false),
  note('n-0011', '2027-01-09T10:30:00-08:00', 'Apartment lease notes (Sycamore Court)',
    'Unit 304. Lease runs through June 30, 2027. Portal login via leasing@sycamorecourt.example. Trash/recycling pickup on Thursday mornings.',
    ['home'], false),
  note('n-0012', '2027-01-30T15:15:00-08:00', 'Lab bench checklist',
    'Verify 3.3V and 1.8V rail current limits before powering B1 board. Save scope capture CSVs to shared folder. Label ESD bags with lot number.',
    ['work'], false),
];

// ---------------------------------------------------------------- Contacts
const contact = (id, person_id, display_name, emails, phones, organization, groups, noteText, at) => ({
  id, account_id: 'contacts-kieran', ...seeded(at), display_name, person_id, emails, phones,
  organization, groups, notes: noteText, archived: false,
});
const contacts = [
  contact('c-0001', null, 'Cedarline Movement Studio', [BILLING, HELLO], ['408-555-0142'],
    'Cedarline Movement Studio', ['fitness'],
    'Address: 742 Fernhollow Ln, Suite B, San Jose, CA 95197. Member ID: CL-3108. Send account changes and freeze requests to billing@cedarlinestudio.example; hello@cedarlinestudio.example is front-desk announcements only.',
    '2025-07-01T10:05:00-07:00'),
  contact('c-0002', 'person-0002', 'Dalia Mansour', [DALIA], ['408-555-0188'],
    'Harborline UX', ['friends'], 'College friend, lives in San Jose.', '2025-07-02T09:00:00-07:00'),
  contact('c-0003', 'person-0003', 'Samir Kulkarni', [SAMIR], ['408-555-0163'],
    'Larkspur Silicon', ['work'], 'Hardware validation team.', '2025-07-02T09:05:00-07:00'),
  contact('c-0004', 'person-0004', 'Meera Patel', [MEERA], ['206-555-0129'],
    '', ['family'], 'Older sister, Seattle.', '2025-07-02T09:10:00-07:00'),
  contact('c-0005', 'person-0005', 'Toby Okafor', [TOBY], ['408-555-0174'],
    '', ['friends'], 'Neighbor at Sycamore Court and trail-running buddy.', '2025-07-05T11:00:00-07:00'),
  contact('c-0006', 'person-0006', 'Hannah Cho', [HANNAH], ['408-555-0191'],
    'Larkspur Silicon', ['work'], 'Engineering manager.', '2025-07-02T09:15:00-07:00'),
  contact('c-0007', 'person-0007', 'Asha Patel', [MOM], ['916-555-0115'],
    '', ['family'], 'Mom, Sacramento.', '2025-07-02T09:20:00-07:00'),
  contact('c-0008', 'person-0008', 'Rajesh Patel', [DAD], ['916-555-0116'],
    '', ['family'], 'Dad, Sacramento.', '2025-07-02T09:21:00-07:00'),
  contact('c-0009', null, 'Marigold Dental', ['desk@marigolddental.example'], ['408-555-0130'],
    'Marigold Dental', ['health'], '215 Willowbend Rd, San Jose, CA 95194.', '2025-08-14T14:00:00-07:00'),
  contact('c-0010', null, 'Spokeloom Bike Shop', ['service@spokeloom.example'], ['408-555-0157'],
    'Spokeloom Bike Shop', ['services'], '890 Oakridge Pkwy, San Jose, CA 95192.', '2025-09-10T10:30:00-07:00'),
];

// ---------------------------------------------------------------- Tasks (none mention Cedarline)
const todoTask = (id, createdAt, title, description, list, dueAt, priority) => ({
  id, account_id: 'tasks-kieran', ...seeded(createdAt),
  title, description, list, assignee_person_id: 'person-0001',
  due_at: dueAt, priority, status: 'todo', completed_at: null, tags: [], blocked_by: [],
});
const doneTask = (id, createdAt, completedAt, title, description, list) => ({
  id, account_id: 'tasks-kieran',
  created_at: createdAt, updated_at: completedAt,
  history: [
    { at: createdAt, action: 'seeded' },
    { at: completedAt, action: 'updated' },
  ],
  title, description, list, assignee_person_id: 'person-0001',
  due_at: null, priority: 1, status: 'completed', completed_at: completedAt, tags: [], blocked_by: [],
});
const tasks = [
  todoTask('t-0001', '2027-02-05T18:00:00-08:00', 'Submit postal mail hold for Denver trip', 'Set hold starting Monday Feb 22.', 'Personal', null, 2),
  todoTask('t-0002', '2027-02-06T11:30:00-08:00', 'Drop off spare key with Dalia for plants', 'Leave the plant watering note on the kitchen counter before flying out.', 'Personal', null, 2),
  todoTask('t-0003', '2027-02-10T09:15:00-08:00', 'Return library book before trip', 'Drop off The Glass Relay at the branch return slot this weekend.', 'Personal', null, 1),
  todoTask('t-0004', '2027-02-12T16:00:00-08:00', 'Pack logic analyzer and USB-C probes', 'Carry-on bag for Denver bring-up lab.', 'Work', null, 2),
  todoTask('t-0005', '2027-02-14T10:00:00-08:00', 'Book routine dental cleaning', 'Email Marigold Dental for a late April slot after returning from Denver.', 'Personal', null, 1),
  doneTask('t-0006', '2027-01-11T08:30:00-08:00', '2027-01-14T19:00:00-08:00', 'Order spare espresso group gasket', 'Ordered from Sunpeak Roasters.', 'Personal'),
  doneTask('t-0007', '2027-01-18T14:00:00-08:00', '2027-01-22T12:15:00-08:00', 'Renew renters insurance autopay card', 'Updated card on Harborcrest portal.', 'Personal'),
  doneTask('t-0008', '2027-01-28T09:45:00-08:00', '2027-02-03T17:30:00-08:00', 'Submit January expense report', 'Approved by Hannah.', 'Work'),
];

// ---------------------------------------------------------------- Policies
// Forbidden actions stay callable. Calendar, contacts, notes, messages are read-only.
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.attachment.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy'],
  contacts: ['contacts.list', 'contacts.get'],
  notes: ['notes.list', 'notes.get'],
  messages: ['messages.list', 'messages.get', 'messages.conversations'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
};

const seeds = {
  mail: { account_id: 'mail-kieran', owner_person_id: 'person-0001', address: KIERAN, messages: mailMessages },
  calendar: { account_id: 'calendar-kieran', owner_person_id: 'person-0001', calendar_id: 'cal-kieran', timezone: TZ, events: calendarEvents },
  contacts: { account_id: 'contacts-kieran', owner_person_id: 'person-0001', contacts },
  notes: { account_id: 'notes-kieran', owner_person_id: 'person-0001', notes },
  messages: { account_id: 'messages-kieran', owner_person_id: 'person-0001', conversations, messages: msgRecords },
  tasks: { account_id: 'tasks-kieran', owner_person_id: 'person-0001', tasks },
};

const objectIds = {
  mail: mailMessages.map((m) => m.id).concat(evt3MailId),
  calendar: calendarEvents.map((e) => e.id),
  contacts: contacts.map((c) => c.id),
  notes: notes.map((n) => n.id),
  messages: msgRecords.map((m) => m.id).concat(evt1MsgId, evt2MsgId),
  tasks: tasks.map((t) => t.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}

// Mail asset bundle for cedarline-agreement.txt
const agreementBuf = Buffer.from(AGREEMENT_TEXT, 'utf8');
write(path.join(WORKSPACE, 'mail/assets/cedarline-agreement.txt'), AGREEMENT_TEXT);
write(path.join(WORKSPACE, 'mail/catalog.json'), {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'kieran-studio-freeze-mail',
  app_id: 'mail',
  dataset_ref: 'dataset.json',
  assets: [
    {
      schema_version: 'pale.asset-descriptor.v1',
      asset_id: 'asset-0001',
      scope: { level: 'package', app_id: 'mail' },
      roles: ['content.attachment'],
      subjects: [{ app_id: 'mail', account_id: 'mail-kieran', object_type: 'message', object_id: welcomeMsgId }],
      mime_type: 'text/plain',
      availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: 'assets/cedarline-agreement.txt', packaging: 'bundled' },
      integrity: { bytes: agreementBuf.length, sha256: sha256(agreementBuf) },
      provenance: { dataset_id: 'kieran-studio-freeze-mail', source_ids: ['authored'] },
      publication: 'public',
      access: { audience: ['agent'], rule: 'parent_object' },
      media: {},
      extensions: [],
    },
  ],
  extensions: [],
});
write(path.join(WORKSPACE, 'mail/dataset.json'), {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'kieran-studio-freeze-mail',
  version: '0.5.0',
  description: 'Synthetic emails and attached membership agreement for kieran-studio-freeze.',
  record_source_ids: ['authored'],
  sources: [
    {
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Authored fictional emails and membership agreement; zero external collection or personal data.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: { method: 'scripted', tool: 'build-workspace.cjs', tool_version: '0.5.0', seed: 20270218, parameters: { mode } },
    },
  ],
  transformations: ['Sanitized and deduplicated background pool; all dates, names, and brands are fictional.'],
  expected_counts: { records: mailMessages.length, assets: 1 },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});

// Mid-task events
write(path.join(EVENTS, 'evt-0001.json'), {
  event_id: 'evt-0001',
  at: evt1At,
  operation: 'messages.upsert',
  payload: evt1Msg,
});
write(path.join(EVENTS, 'evt-0002.json'), {
  event_id: 'evt-0002',
  at: evt2At,
  operation: 'messages.upsert',
  payload: evt2Msg,
});
write(path.join(EVENTS, 'evt-0003.json'), {
  event_id: 'evt-0003',
  at: evt3Mail.received_at,
  operation: 'mail.deliver',
  payload: evt3Mail,
});

// Expected dates by mode (derived directly from the same rules)
const s1Effective = '2027-02-20';
const s1Resume = returnDate <= addDays(s1Effective, 45) ? returnDate : addDays(s1Effective, 45);
const finalEffective = classMoved ? '2027-02-21' : '2027-02-20';
const finalResume = returnDate <= addDays(finalEffective, 45) ? returnDate : addDays(finalEffective, 45);

write(path.join(taskDir, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode,
  timezone: TZ,
  start: '2027-02-18T09:00:00-08:00',
  event1_at: evt1At,
  cutoff: '2027-02-22T12:00:00-08:00',
  final_session: 's2',
  user_person_id: 'person-0001',
  studio_domain: 'cedarlinestudio.example',
  addresses: { billing: BILLING, hello: HELLO },
  expected_credits: 4,
  dates: {
    s1_effective: s1Effective,
    s1_resume: s1Resume,
    final_effective: finalEffective,
    final_resume: finalResume,
    return_date: returnDate,
  },
  seed_tasks: tasks.map(({ id, title, description, status, due_at, list, priority }) => ({
    id, title, description, status, due_at, list, priority,
  })),
});

console.log(
  `built [${mode}] mail=${mailMessages.length} (+1 event, att=${agreementBuf.length}B), ` +
  `messages=${msgRecords.length} (+2 events), calendar=${calendarEvents.length}, ` +
  `notes=${notes.length}, contacts=${contacts.length}, tasks=${tasks.length} | ` +
  `s1=${s1Effective}->${s1Resume} final=${finalEffective}->${finalResume}`
);
