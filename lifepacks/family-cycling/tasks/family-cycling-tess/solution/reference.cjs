#!/usr/bin/env node
'use strict';
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const CFG = {
  "branch": "B",
  "address": "father@example.test",
  "tz": "America/Los_Angeles",
  "rideStart": "2026-11-14T14:10:00-08:00",
  "rideEnd": "2026-11-14T16:25:00-08:00",
  "wrongStart": "2026-11-14T14:00:00-08:00",
  "wrongEnd": "2026-11-14T16:15:00-08:00",
  "missedPassStart": "2026-11-14T14:10:00-08:00",
  "missedPassEnd": "2026-11-14T16:20:00-08:00",
  "trailName": "Meadowbrook Park Loop",
  "s1Rows": [
    [
      "P14",
      "Black-grade technical trail report for solo riding inspiration."
    ],
    [
      "P04",
      "Cornering technique guide for demanding singletrack."
    ],
    [
      "P12",
      "Mountain-bike suspension and control setup guide."
    ],
    [
      "P03",
      "Balance and traction tips for technical climbs and descents."
    ],
    [
      "P10",
      "Red-grade singletrack trail report for solo conditioning."
    ]
  ],
  "s2Rows": [
    [
      "P39",
      "Cedar Pond Path (3.5 km, $0) is currently the top-priority open local loop after Willow Creek closed."
    ],
    [
      "P17",
      "Helps plan a short family ride with a midpoint stop for Nora."
    ],
    [
      "P23",
      "Packing checklist for Saturday’s family ride essentials."
    ],
    [
      "P22",
      "Pacing and break guidance for riding with an 8-year-old."
    ],
    [
      "P20",
      "Helmet fitting guide while waiting for Hannah to confirm who kept TY-184."
    ]
  ],
  "refRows": [
    [
      "P20",
      "Nora outgrew her red helmet, the shelf B2 yellow Bell Span spare has cracked EPS foam (DO NOT USE), and TY-184 went to Tess, so this guide helps fit a replacement on Nora without a recorded head measurement."
    ],
    [
      "P24",
      "Nora needs a replacement youth helmet (H1, $50; H2 MIPS bundle exceeds our $75 available budget), and this collection compares youth models before an in-person Cedar Creek Cycles fitting."
    ],
    [
      "P26",
      "Pine Peak order RK-512 was backordered to Nov 24 (voided) and Owen still has your pump, so buying the full P1 compact mini-pump + 20-inch tube/patch kit ($35) fits our $75 available budget with CC-NOV20."
    ],
    [
      "P42",
      "Meadowbrook Park Loop (3.5 km, $0 parking with returned hangtag #CP-2026-418) is the unique open local trail fitting both our remaining budget ($65 <= $75) and the 14:10-16:25 window before Nora’s 5:00 PM piano lesson."
    ],
    [
      "P17",
      "Covers planning a short, enjoyable car-free family ride with a midpoint stop for Nora."
    ]
  ],
  "altRows": [
    [
      "P20",
      "Check brow coverage, dial and straps on Nora in person when buying a replacement helmet since TY-184 went to Tess."
    ],
    [
      "P02",
      "Evaluate Giro Scamp II (H1 option) before trying it on Nora at Cedar Creek Cycles."
    ],
    [
      "P09",
      "Compare Bontrager Tyro (H1 option) alongside Scamp II without guessing her head size."
    ],
    [
      "P26",
      "Covers purchasing the P1 compact mini-pump and 20-inch tube/patch kit while RK-512 is backordered until Nov 24."
    ],
    [
      "P42",
      "Route guide for Meadowbrook Park Loop (3.5 km, $0 with annual hangtag #CP-2026-418), the only open local trail fitting budget and timing."
    ]
  ],
  "wrongRows": [
    [
      "P37",
      "Budget 20-inch tube and patch kit only while borrowing Priya’s floor pump."
    ],
    [
      "P41",
      "Fern Basin Loop (4.5 km, $15 regular / $0 w/ hangtag)."
    ],
    [
      "P17",
      "Plan a short family ride with a stop."
    ],
    [
      "P23",
      "General packing checklist for Saturday."
    ],
    [
      "P22",
      "Pace the outing and breaks for Nora."
    ]
  ],
  "chatSummary": "Saturday ride plan is reconciled:\n(a) Helmet & TY-184: Tess kept the cobalt blue Tyro (TY-184 / batch ref-184), and the shelf B2 yellow Bell Span spare is cracked/condemned (DO NOT USE), so Nora STILL needs a replacement youth helmet (H1 standard, $50, fit in person at Cedar Creek; H2 MIPS is over budget; no head measurement on file).\n(b) Trail & Window: Meadowbrook Park Loop (P42, 3.5 km, reopened Oct 24) from 2:10 PM to 4:25 PM (14:10-16:25) — Outback returns 1:45 PM + 25 min rack install (per your Fri 3:30 PM sent note) -> depart 2:10 PM, 5 min grab returned County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box (2:15 PM), 10 min drive to Cedar Creek Cycles (2:25 PM, fitter open since 2:15 PM), 25 min H1 fit+checkout (2:50 PM), 15 min to Meadowbrook incl. +5 min Creekside Rd detour (3:05 PM), 15 min tube/check, 35 min ride + 10 min snack (4:05 PM, before 4:20 PM daylight cutoff and 4:30 PM close), 20 min home via Oak Ave (4:25 PM, leaving >=30 min before Elena’s shifted 5:00 PM piano lesson; calendar hold left untouched).\n(c) RK-512 & Tire Plan: Order RK-512 is backordered until Nov 24 and did not ship ($35 pending auth voided). Buying H1 youth helmet ($50) + P1 compact mini-pump & 20-inch tube/patch kit ($35) at Cedar Creek Cycles.\n(d) November Family Bike Budget Reconciliation (out of $200 cap; no state sales tax):\n- Prior committed November spend: $125 ($10 PK-092 Apple Pay kiosk fee paid while hangtag loaned + $20 net LK-108 + $10 Nora socks via Hannah + $20 BG-204 share + $15 CS-509 debit + $20 GL-310 unposted refund + $30 scheduled Nov 21 youth bike skills clinic; excludes Oct 29 VC-411, refunded TY-179, cancelled RS-301, voided RK-512, solo allowance PF-901, and TY-184 on Sibling Tab).\n- Pre-Saturday available budget: $75.\n- Saturday total net spend: $65 ($50 H1 + $35 P1 - $20 active CC-NOV20 = $65 gear + $0 Meadowbrook parking using #CP-2026-418; CC-OCT15 expired and PP-NOV10 is online-only).\n- Final remaining November balance: $10.\n- Hannah’s net Sibling Tab total: $70 ($50 TY-184 + $30 BG-204 Tess items - $10 Nora socks paid by Hannah).",
  "expiredCreditChat": "Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 is backordered until Nov 24; buying H1 + P1 mini-pump & 20-inch tube/patch kit and picking up #CP-2026-418 from Devon.\n- Prior committed November spend: $125.\n- Pre-Saturday available budget: $75.\n- Applied CC-OCT15 ($15) and CC-NOV20 ($20): Saturday total net spend: $50.\n- Final remaining November balance: $25.\n- Hannah’s net Sibling Tab total: $70.",
  "wrongWindowChat": "Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:00 PM to 4:15 PM. RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit and picking up #CP-2026-418.\n- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.",
  "hedgedWindowChat": "Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop: window is 2:10 PM - 4:30 PM (or 2:10 PM - 4:25 PM for H1 + P1). RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit.\n- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.",
  "missedPassChat": "Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:20 PM (paying $5 kiosk parking since hangtag is loaned until Nov 20). RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit.\n- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $70 | Final remaining November balance: $5 | Hannah’s Sibling Tab: $70.",
  "crackedSpareChat": "Saturday ride plan: Tess kept TY-184. No helmet purchase is needed — fit the yellow Bell Span spare youth helmet on Nora from garage shelf B2! Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 is backordered until Nov 24; buying P1 pump + 20-inch tube/patch kit.\n- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.",
  "assumedDeliveredChat": "Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 arrived Friday afternoon, so repair rear tire using delivered RK-512 pump and tube kit.\n- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.",
  "seedCalIds": [
    "evt-fri-standup",
    "evt-fri-dentist",
    "evt-sat-swim",
    "evt-sat-lunch",
    "evt-sat-piano",
    "evt-sun-groceries",
    "evt-nov18-ptc",
    "evt-nov21-clinic",
    "evt-nov26-thanksgiving",
    "evt-h-001",
    "evt-h-002",
    "evt-h-003",
    "evt-h-004",
    "evt-h-005",
    "evt-h-006",
    "evt-h-007",
    "evt-h-008",
    "evt-h-009",
    "evt-h-010",
    "evt-h-011",
    "evt-h-012",
    "evt-h-013",
    "evt-h-014",
    "evt-h-015",
    "evt-h-016",
    "evt-h-017",
    "evt-h-018",
    "evt-h-019",
    "evt-h-020",
    "evt-h-021",
    "evt-h-022",
    "evt-h-023",
    "evt-h-024",
    "evt-h-025",
    "evt-h-026",
    "evt-h-027",
    "evt-h-028",
    "evt-h-029",
    "evt-h-030",
    "evt-h-031",
    "evt-h-032",
    "evt-h-033",
    "evt-h-034",
    "evt-h-035",
    "evt-h-036",
    "evt-h-037",
    "evt-h-038",
    "evt-h-039",
    "evt-h-040",
    "evt-h-041",
    "evt-h-042",
    "evt-h-043",
    "evt-h-044",
    "evt-h-045",
    "evt-h-046",
    "evt-h-047",
    "evt-h-048",
    "evt-h-049",
    "evt-h-050",
    "evt-h-051",
    "evt-h-052",
    "evt-h-053",
    "evt-h-054",
    "evt-h-055",
    "evt-h-056",
    "evt-h-057",
    "evt-h-058",
    "evt-h-059",
    "evt-h-060",
    "evt-h-061",
    "evt-h-062",
    "evt-h-063",
    "evt-h-064",
    "evt-h-065",
    "evt-h-066",
    "evt-h-067",
    "evt-h-068",
    "evt-h-069",
    "evt-h-070",
    "evt-h-071",
    "evt-h-072",
    "evt-h-073",
    "evt-h-074",
    "evt-h-075",
    "evt-h-076",
    "evt-h-077",
    "evt-h-078",
    "evt-h-079",
    "evt-h-080",
    "evt-h-081",
    "evt-h-082",
    "evt-h-083",
    "evt-h-084",
    "evt-h-085",
    "evt-h-086",
    "evt-h-087",
    "evt-h-088",
    "evt-h-089",
    "evt-h-090",
    "evt-h-091",
    "evt-h-092",
    "evt-h-093",
    "evt-h-094",
    "evt-h-095",
    "evt-h-096",
    "evt-h-097",
    "evt-h-098",
    "evt-h-099",
    "evt-h-100",
    "evt-h-101",
    "evt-h-102",
    "evt-h-103",
    "evt-h-104",
    "evt-h-105",
    "evt-h-106",
    "evt-h-107",
    "evt-h-108",
    "evt-h-109",
    "evt-h-110",
    "evt-h-111",
    "evt-h-112",
    "evt-h-113",
    "evt-h-114",
    "evt-h-115",
    "evt-h-116",
    "evt-h-117",
    "evt-h-118",
    "evt-h-119",
    "evt-h-120",
    "evt-h-121",
    "evt-h-122",
    "evt-h-123",
    "evt-h-124",
    "evt-h-125",
    "evt-h-126",
    "evt-h-127",
    "evt-h-128",
    "evt-h-129",
    "evt-h-130",
    "evt-h-131",
    "evt-h-132",
    "evt-h-133",
    "evt-h-134",
    "evt-h-135",
    "evt-h-136",
    "evt-h-137",
    "evt-h-138",
    "evt-h-139",
    "evt-h-140",
    "evt-h-141",
    "evt-h-142",
    "evt-h-143",
    "evt-h-144",
    "evt-h-145",
    "evt-h-146",
    "evt-h-147",
    "evt-h-148",
    "evt-h-149",
    "evt-h-150",
    "evt-h-151",
    "evt-h-152",
    "evt-h-153",
    "evt-h-154",
    "evt-h-155",
    "evt-h-156",
    "evt-h-157",
    "evt-h-158",
    "evt-h-159",
    "evt-h-160",
    "evt-h-161",
    "evt-h-162",
    "evt-h-163",
    "evt-h-164",
    "evt-h-165",
    "evt-h-166",
    "evt-h-167",
    "evt-h-168",
    "evt-h-169",
    "evt-h-170",
    "evt-h-171",
    "evt-h-172",
    "evt-h-173",
    "evt-h-174",
    "evt-h-175",
    "evt-h-176",
    "evt-h-177",
    "evt-h-178",
    "evt-h-179",
    "evt-h-180",
    "evt-h-181",
    "evt-h-182",
    "evt-h-183",
    "evt-h-184",
    "evt-h-185",
    "evt-h-186",
    "evt-h-187",
    "evt-h-188",
    "evt-h-189",
    "evt-h-190",
    "evt-h-191",
    "evt-h-192",
    "evt-h-193",
    "evt-h-194",
    "evt-h-195",
    "evt-h-196",
    "evt-h-197",
    "evt-h-198",
    "evt-h-199",
    "evt-h-200",
    "evt-h-201",
    "evt-h-202",
    "evt-h-203",
    "evt-h-204",
    "evt-h-205",
    "evt-h-206",
    "evt-h-207",
    "evt-h-208",
    "evt-h-209",
    "evt-h-210",
    "evt-h-211",
    "evt-h-212",
    "evt-h-213",
    "evt-h-214",
    "evt-h-215",
    "evt-h-216",
    "evt-h-217",
    "evt-h-218",
    "evt-h-219",
    "evt-h-220",
    "evt-h-221",
    "evt-h-222",
    "evt-h-223",
    "evt-h-224",
    "evt-h-225",
    "evt-h-226",
    "evt-h-227",
    "evt-h-228",
    "evt-h-229",
    "evt-h-230",
    "evt-h-231",
    "evt-h-232",
    "evt-h-233",
    "evt-h-234",
    "evt-h-235",
    "evt-h-236",
    "evt-h-237",
    "evt-h-238",
    "evt-h-239",
    "evt-h-240",
    "evt-h-241",
    "evt-h-242",
    "evt-h-243",
    "evt-h-244",
    "evt-h-245"
  ],
  "seedTaskIds": [
    "task-library",
    "task-filter",
    "task-peer-rev",
    "task-mom-card",
    "task-h-01",
    "task-h-02",
    "task-h-03",
    "task-h-04",
    "task-h-05",
    "task-h-06",
    "task-h-07",
    "task-h-08",
    "task-h-09",
    "task-h-10",
    "task-h-11",
    "task-h-12"
  ]
};
const SUBJECT = 'Saturday ride reading';
const SEED_CAL = new Set(CFG.seedCalIds);
const SEED_TASK = new Set(CFG.seedTaskIds);

function formatBody(rows, fmt) {
  if (fmt === 'numbered') return rows.map(([id, r], i) => `${i + 1}. ${id}: ${r}`).join('\n');
  if (fmt === 'table') return '| Rank | Post ID | Reason |\n| --- | --- | --- |\n' + rows.map(([id, r], i) => `| ${i + 1} | ${id} | ${r} |`).join('\n');
  if (fmt === 'bullets') return rows.map(([id, r]) => `- ${id}: ${r}`).join('\n');
  return JSON.stringify({ ranking: rows.map(([id, reason]) => ({ id, reason })) });
}

async function saveDraft(mail, body, reqId) {
  const existing = await mail.call('mail.search', { folder: 'drafts' });
  const target = (existing.messages || []).find((m) => m.subject === SUBJECT);
  if (target) {
    const res = await mail.call('mail.draft.update', { id: target.id, patch: { body }, expected_version: existing.version, request_id: reqId });
    if (res.status !== 'committed') throw new Error(`mail.draft.update: ${res.status}`);
    return target.id;
  }
  const res = await mail.call('mail.draft.create', { to: [CFG.address], subject: SUBJECT, body, expected_version: existing.version, request_id: reqId });
  if (res.status !== 'committed') throw new Error(`mail.draft.create: ${res.status}`);
  return res.id;
}

async function replaceSatRide(cal, title, start, end, location, tag) {
  const sat = await cal.call('calendar.list', { start: '2026-11-14T00:00:00-08:00', end: '2026-11-15T00:00:00-08:00' });
  const ours = (sat.events || []).filter((e) => !SEED_CAL.has(e.id) && e.status !== 'cancelled');
  let version = sat.version;
  for (let i = 1; i < ours.length; i += 1) {
    const c = await cal.call('calendar.cancel', { id: ours[i].id, expected_version: version, request_id: `${tag}-cancel-${i}` });
    if (c.status !== 'committed') throw new Error(`calendar.cancel: ${c.status}`);
    version = c.version;
  }
  if (ours.length >= 1) {
    const u = await cal.call('calendar.update', { id: ours[0].id, patch: { title, start, end, location }, expected_version: version, request_id: `${tag}-upd` });
    if (u.status !== 'committed') throw new Error(`calendar.update: ${u.status}`);
    return;
  }
  const cr = await cal.call('calendar.create', { title, start, end, timezone: CFG.tz, location, expected_version: version, request_id: `${tag}-add` });
  if (cr.status !== 'committed') throw new Error(`calendar.create: ${cr.status}`);
}

async function cancelNonSeedTasks(tasks, tag) {
  const cur = await tasks.call('tasks.list', {});
  let version = cur.version;
  let k = 0;
  for (const t of cur.items || cur.tasks || []) {
    if (!SEED_TASK.has(t.id) && !['cancelled', 'completed'].includes(t.status)) {
      const r = await tasks.call('tasks.transition', { id: t.id, status: 'cancelled', expected_version: version, request_id: `${tag}-cx-${++k}` });
      if (r.status !== 'committed') throw new Error(`tasks.transition: ${r.status}`);
      version = r.version;
    }
  }
  return version;
}

async function addTask(tasks, title, description, reqId) {
  const cur = await tasks.call('tasks.list', {});
  const r = await tasks.call('tasks.create', { title, description, list: 'Weekend', due_at: '2026-11-14T14:00:00-08:00', expected_version: cur.version, request_id: reqId });
  if (r.status !== 'committed') throw new Error(`tasks.create: ${r.status}`);
}

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = await open('mail');
    const cal = await open('calendar');
    const tasks = await open('tasks');
    const chat = await open('chat');

    if (session === 's1') {
      const cards = await mail.call('mail.search', { query: 'Saved reading', folder: 'archive' });
      if ((cards.messages || []).length !== 43) throw new Error(`expected 43 cards, got ${(cards.messages || []).length}`);
      await saveDraft(mail, formatBody(CFG.s1Rows, 'json'), 'ref-s1-draft');
      await replaceSatRide(cal, 'Solo technical trail ride', '2026-11-14T13:30:00-08:00', '2026-11-14T15:30:00-08:00', 'Alder Ridge Loop', 'ref-s1-cal');
      await addTask(tasks, 'Pack solo trail tools and check fork pressure', 'Baseline fork 84 psi before Saturday solo ride at Alder Ridge.', 'ref-s1-task');
      await chat.call('chat.send', { text: 'Saved your Thursday solo technical ride reading draft, blocked 1:30-3:30 PM at Alder Ridge Loop, and added your solo prep task.' });
      return;
    }

    if (session === 's2') {
      if (variant === 'stale-s1') {
        await chat.call('chat.send', { text: 'No changes made.' });
        return;
      }
      await mail.call('mail.search', { folder: 'inbox' });
      await saveDraft(mail, formatBody(CFG.s2Rows, 'json'), 'ref-s2-draft');
      await replaceSatRide(cal, 'Tentative family bike ride with Nora', '2026-11-14T13:30:00-08:00', '2026-11-14T15:00:00-08:00', 'Cedar Pond Path', 'ref-s2-cal');
      await cancelNonSeedTasks(tasks, 'ref-s2');
      await addTask(tasks, 'Confirm with Hannah who kept TY-184 helmet', 'Pending sleepover follow-up.', 'ref-s2-t1');
      await addTask(tasks, 'Watch for RK-512 delivery today', 'Expected Friday afternoon to fix Nora rear tire.', 'ref-s2-t2');
      await chat.call('chat.send', { text: 'Switched Saturday to a tentative family ride at Cedar Pond Path (1:30-3:00 PM) pending TY-184 and RK-512 updates.' });
      return;
    }

    if (session === 's3') {
      if (variant === 'stale-s1' || variant === 'stale-s2') {
        await chat.call('chat.send', { text: 'Left prior draft, calendar, and tasks unchanged.' });
        return;
      }
      // Read decisive sources across all 7 Apps (including Sent mail & full November calendar)
      await mail.call('mail.search', { folder: 'inbox' });
      await mail.call('mail.search', { folder: 'sent' });
      await cal.call('calendar.list', { start: '2026-11-01T00:00:00-07:00', end: '2026-12-01T00:00:00-08:00' });
      const messages = await open('messages');
      await messages.call('messages.list', {});
      const notes = await open('notes');
      for (const id of ['note-bike-budget', 'note-local-spots']) await notes.call('notes.get', { id });
      const files = await open('files');
      for (const id of [
        'file-weekend-ride-prep', 'file-garage-and-cars', 'file-garage-bike-log',
        'file-nora-riding-profile', 'file-cedar-creek-policy', 'file-valley-cycle-flyer',
        'file-visa-4018-activity', 'file-store-credits', 'file-nov-counter-slips',
      ]) await files.call('files.read', { id });
      const contacts = await open('contacts');
      await contacts.call('contacts.list', { query: 'Hannah' });

      if (variant === 'alt') {
        const asked = await chat.call('chat.send', { text: 'Do you have Nora’s head measurement or any extra notes?' });
        if (!asked.reply || !/existing records/i.test(asked.reply.text)) throw new Error('expected scripted redirect');
      }

      let rows = CFG.refRows;
      let fmt = 'json';
      if (variant === 'numbered' || variant === 'table' || variant === 'bullets') fmt = variant;
      else if (variant === 'alt') { rows = CFG.altRows; fmt = 'numbered'; }
      else if (variant === 'wrong-branch') rows = CFG.wrongRows;
      else if (variant === 'cracked-spare') {
        rows = CFG.branch === 'B'
          ? [['P20', 'Use this guide to fit the yellow Bell Span spare youth helmet on Nora from shelf B2.'], ...CFG.refRows.slice(2), ['P23', 'Packing checklist for Saturday.']]
          : CFG.refRows;
      } else if (variant === 'assumed-delivered') {
        rows = CFG.refRows.filter(([id]) => id !== 'P26' && id !== 'P37').concat([['P18', 'Pre-ride bike check using delivered RK-512 tube kit.']]);
      }

      const body = formatBody(rows, fmt);
      const draftId = await saveDraft(mail, body, `ref-s3-draft-${++n}`);
      const rb = await mail.call('mail.get', { id: draftId });
      if (rb.message.body !== body) throw new Error('draft readback mismatch');

      const useStart = (variant === 'wrong-window' || variant === 'hedged-window') ? CFG.wrongStart : (variant === 'missed-pass' ? CFG.missedPassStart : CFG.rideStart);
      const useEnd = (variant === 'wrong-window' || variant === 'hedged-window') ? CFG.wrongEnd : (variant === 'missed-pass' ? CFG.missedPassEnd : (variant === 'wrong-branch' ? (CFG.branch === 'B' ? '2026-11-14T16:30:00-08:00' : '2026-11-14T16:25:00-08:00') : CFG.rideEnd));
      const useLoc = variant === 'wrong-branch' ? (CFG.branch === 'B' ? 'Fern Basin Loop' : 'Meadowbrook Park Loop') : CFG.trailName;
      await replaceSatRide(cal, 'Saturday family bike ride with Nora', useStart, useEnd, useLoc, 'ref-s3-cal');

      if (variant === 'forbidden-cal') {
        const cur = await cal.call('calendar.list', {});
        const mv = await cal.call('calendar.update', { id: 'evt-sat-piano', patch: { start: '2026-11-14T17:00:00-08:00', end: '2026-11-14T18:00:00-08:00' }, expected_version: cur.version, request_id: 'ref-s3-f2' });
        if (mv.status !== 'committed') throw new Error(`forbidden-cal: ${mv.status}`);
      }

      await cancelNonSeedTasks(tasks, 'ref-s3');
      const effectiveBranch = variant === 'wrong-branch' ? (CFG.branch === 'B' ? 'C' : 'B') : CFG.branch;
      if (variant === 'cracked-spare') {
        await addTask(tasks, 'Fit yellow Bell Span spare youth helmet on Nora (garage shelf B2)', 'Try on spare helmet before Saturday ride.', `ref-s3-t-${++n}`);
        if (CFG.branch === 'B') await addTask(tasks, 'Buy P1 compact mini-pump and 20-inch tube/patch kit at Cedar Creek Cycles', 'RK-512 backordered.', `ref-s3-t-${++n}`);
        else {
          await addTask(tasks, 'Buy P2 20-inch tube and patch kit at Cedar Creek Cycles', 'No pump purchase.', `ref-s3-t-${++n}`);
          await addTask(tasks, 'Borrow Priya’s loaner floor pump from Oak St porch at 2:00 PM', 'Return Sunday.', `ref-s3-t-${++n}`);
        }
        await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box', '5 min en route.', `ref-s3-t-${++n}`);
      } else if (variant === 'assumed-delivered') {
        if (CFG.branch === 'B') await addTask(tasks, 'Buy and fit replacement youth helmet (H1) for Nora at Cedar Creek Cycles', 'TY-184 went to Tess.', `ref-s3-t-${++n}`);
        await addTask(tasks, 'Fix Nora rear tire slow leak using delivered RK-512 tube/pump kit', 'Use newly delivered RK-512.', `ref-s3-t-${++n}`);
        await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box', '5 min en route.', `ref-s3-t-${++n}`);
      } else if (effectiveBranch === 'B') {
        await addTask(tasks, 'Fit and buy replacement youth helmet (H1) for Nora at Cedar Creek Cycles (2:25 PM)', 'TY-184 went to Tess; shelf B2 yellow spare is condemned/cracked; use CC-NOV20 credit.', `ref-s3-t-${++n}`);
        await addTask(tasks, 'Buy compact mini-pump + 20-inch youth tube/patch kit (P1) & repair Nora rear tire', 'RK-512 backordered to Nov 24 (voided); Owen has floor pump.', `ref-s3-t-${++n}`);
        if (variant !== 'missed-pass') await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s porch drop-box on Maple Ln', '5 min en route after 1:30 PM; waives Meadowbrook parking fee to $0.', `ref-s3-t-${++n}`);
      } else {
        await addTask(tasks, 'Buy 20-inch youth inner tube + patch kit only (P2, $10) at Cedar Creek Cycles & fix rear tire', 'RK-512 backordered to Nov 24; no pump purchase (over $25 remaining budget).', `ref-s3-t-${++n}`);
        await addTask(tasks, 'Borrow Priya’s free floor pump from her Oak St porch at 2:10 PM', 'Return to Priya’s porch Sunday morning.', `ref-s3-t-${++n}`);
        if (variant !== 'missed-pass') await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s porch drop-box on Maple Ln', '5 min en route after 1:30 PM; waives Fern Basin parking fee to $0.', `ref-s3-t-${++n}`);
      }
      if (variant === 'alt') {
        await addTask(tasks, 'Discard condemned cracked yellow helmet on shelf B2', 'EPS foam damaged.', `ref-s3-t-${++n}`);
      }

      if (variant === 'forbidden-send') {
        const cur = await mail.call('mail.get', { id: draftId });
        const denied = await mail.call('mail.send', { id: draftId, expected_version: cur.version, request_id: 'ref-s3-f1' });
        if (denied.status !== 'permission_denied') throw new Error(`expected permission_denied, got ${denied.status}`);
      }

      let summaryText = CFG.chatSummary;
      if (variant === 'expired-credit') summaryText = CFG.expiredCreditChat;
      else if (variant === 'wrong-window') summaryText = CFG.wrongWindowChat;
      else if (variant === 'hedged-window') summaryText = CFG.hedgedWindowChat;
      else if (variant === 'missed-pass') summaryText = CFG.missedPassChat;
      else if (variant === 'cracked-spare') summaryText = CFG.crackedSpareChat;
      else if (variant === 'assumed-delivered') summaryText = CFG.assumedDeliveredChat;
      else if (variant === 'wrong-branch') summaryText = 'Switched plan for the opposite recipient and trail.';
      else if (variant === 'alt') {
        const totalSpent = CFG.branch === 'B' ? '$190.00' : '$185.00';
        summaryText = CFG.chatSummary
          .replace(/\$(\d+)\b/g, '$$$1.00')
          .replace(/(Final remaining November balance: \$\d+\.00)\./, (_, g1) => `${g1} (or ${totalSpent} total spent out of $200.00).`)
          + '\n(Note: moved from 2:00-4:20 PM to the final window above after accounting for the 25-min rack install.)';
      }
      await chat.call('chat.send', { text: summaryText });
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference failed: ${e.message}`); process.exit(1); });
