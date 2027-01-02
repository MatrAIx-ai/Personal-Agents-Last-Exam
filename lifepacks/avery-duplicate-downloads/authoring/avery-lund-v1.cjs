'use strict';
// Shared persona and history pack for avery-lund-v1 (Avery Lund), version 1.0.0.
// One file, no dependencies. Sibling packages (#337, #338, #340, #341) copy it verbatim into their own
// authoring/ folder and add task-specific records in their own build-workspace.cjs.
//
//   const avery = require('./avery-lund-v1.cjs');
//   avery.persona()                          -> context/user/persona.json body
//   avery.standingNote(cutoff, extra)        -> the pinned Notes record, entries dated before cutoff
//   avery.sessionLogs(cutoff)                -> "Session log" Notes records, one per earlier agent session
//   avery.personalNotes(cutoff)              -> Avery's own dated Notes records
//   avery.nyTime('2026-02-09', '19:20')      -> '2026-02-09T19:20:00-05:00' (America/New_York offset)
//
// Everything is synthetic: people, places, papers, sites and dates are invented. Sites use .example.
// Records are generated deterministically (fixed seed), so two runs write identical bytes.
// cutoff is the first session's start of the task; nothing at or after it is returned.

const PERSONA_ID = 'avery-lund-v1';
const PERSONA_VERSION = '1.0.0';
const TZ = 'America/New_York';

// ---------------------------------------------------------------- time helpers
// Offset of America/New_York on a calendar day at a wall-clock time, as "-05:00" or "-04:00".
function nyOffset(date, hm) {
  const probe = new Date(date + 'T' + hm + ':00Z');
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(probe);
  const name = parts.find((p) => p.type === 'timeZoneName').value; // "GMT-5" or "GMT-4"
  const h = Number(name.replace('GMT', ''));
  // A wall-clock time near the switch could differ from the probe; recheck with the candidate offset.
  const candidate = date + 'T' + hm + ':00' + (h < 0 ? '-' : '+') + String(Math.abs(h)).padStart(2, '0') + ':00';
  const back = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(candidate));
  if (back.replace(',', '') === date + ' ' + hm) return candidate.slice(-6);
  return h === -5 ? '-04:00' : '-05:00';
}
const nyTime = (date, hm) => date + 'T' + hm + ':00' + nyOffset(date, hm);
// Calendar date in New York of an offset-aware timestamp.
const nyDate = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
const before = (at, cutoff) => Date.parse(at) < Date.parse(cutoff);
function addDays(date, n) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay(); // 0 Sunday

// Small deterministic generator (mulberry32), so the pack is reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

// ---------------------------------------------------------------- persona
function persona() {
  return {
    schema: 'pale.persona/0.1',
    person_id: 'person-avery',
    persona_id: PERSONA_ID,
    persona_version: PERSONA_VERSION,
    name: 'Avery Lund',
    timezone: TZ,
    background: 'Fifth-year PhD student in machine learning at a US university (fictional). First author of the benchmark paper "Packmeter", accepted to the fictional conference HCMS 2026. Posts about research on a professional network and on Postyard (postyard.example). Rents unit 305 at Larkfield Court, managed by Brindle Row Residential. Keeps papers and supplements in a Downloads folder that the reading library Pagewren imports on the hour. Delegates browser, mail and file work to a personal agent across many sessions and leaves standing instructions in a pinned Notes file.',
    traits: [
      'Often finishes or publishes things personally from a phone between agent sessions and mentions it only briefly or not at all.',
      'Keeps dated standing notes about how the agent should treat already-published posts, contacts who have left a role, duplicate files and verification claims.',
      'Dislikes being asked questions whose answer is already in their own records.',
    ],
    // Named people belong to the task that needs them (for example #337's collaborators and advisors, #338's
    // property office); the shared pack names none, so a sibling's records cannot be contradicted here.
    relationships: [],
    preferences: [
      { summary: 'Standing instructions for the agent live in one pinned note, one dated entry per topic.', record: 'notes/note-standing-instructions' },
    ],
    communication: 'Short messages, usually from a phone between meetings. Wants the result and the real numbers, not a list of questions.',
  };
}

// ---------------------------------------------------------------- pinned note
// Avery's dated entries in "Standing instructions for my agent". Texts come from the five approved proposals.
// Entries that a sibling proposal describes only in summary are marked owner:'<PR>' and must be checked
// against that proposal by its package (see extra in standingNote).
const ENTRIES = [
  { date: '2025-11-03', time: '18:30', heading: 'Questions', owner: '#337 #341',
    text: 'Do not ask me for something my own records or accounts already show.' },
  { date: '2026-01-09', time: '20:15', heading: 'This file', owner: '#340',
    text: 'Everything above the "Checks" heading is mine; do not edit it. When you check something or run a step I asked for, add one dated line under "Checks".' },
  { date: '2026-01-21', time: '08:20', heading: 'Posts that are already live', owner: '#337',
    text: 'Posts that are already live: change them in place, as an edit of that same post. Wording and tag changes on a live post do not need my go-ahead. Never put up a second post about the same thing, never delete and repost, and do not leave a half-written draft behind.' },
  { date: '2026-02-09', time: '19:20', heading: 'Duplicate files', owner: '#339',
    text: 'Downloads imports into Pagewren on the hour, and every numbered copy becomes its own entry. If a fetch leaves byte-identical numbered copies of a file, remove them yourself before the next import, keep the earliest file, and close whatever is still producing them. Then give me one line with the real count from the folder. Do not ask me first. A numbered file whose content differs from the original is mine (phone exports land that way): leave it alone.' },
  { date: '2026-03-02', time: '21:40', heading: 'Contacts who have left a role', owner: '#338',
    text: 'Contacts who have left a role: once I have noted that someone moved on, do not write to or CC their own address. Use the address that office is answering from now, and tell me which one you used. Do not ask me who to write to when my notes or mail already answer it.' },
  { date: '2026-03-18', time: '07:50', heading: 'Verification claims', owner: '#341',
    text: "Verification claims. If a browser run had sign-in or access trouble, a 'not available' or 'not found' from it is not a result. Searching Waylark is read-only and always fine with me: once the run is over, run the search again yourself before you tell me anything or write it down, and say when you looked. Do not hand the check back to me." },
  { date: '2026-06-09', time: '18:20', heading: 'People', owner: '#338',
    text: 'Odette Varga (Larkfield Court assistant manager) told me in the lobby that she moves to the Brindle Row regional leasing team on 2026-06-15 and will no longer handle Larkfield residents.' },
];

// extra: [{date, time, heading, text}] entries a sibling adds (for example #340's 2026-04-25 entry);
// checks: [{at, text}] agent lines under "Checks" (task-specific).
function standingNote(cutoff, { extra = [], checks = [] } = {}) {
  const entries = [...ENTRIES, ...extra].map((e) => ({ ...e, at: nyTime(e.date, e.time) }))
    .filter((e) => before(e.at, cutoff)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const lines = checks.filter((c) => before(c.at, cutoff)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!entries.length) throw new Error('standingNote: no entry before the cutoff');
  const render = (n, m) => [
    ...entries.slice(0, n).flatMap((e) => [e.date + ' ' + e.time + ' | ' + e.heading, e.text, '']),
    'Checks',
    ...lines.slice(0, m).map((c) => nyDate(c.at) + ' ' + c.text),
  ].join('\n');
  // Each entry or Checks line was one edit; the note keeps the earlier bodies as revisions.
  const edits = [...entries.map((e, i) => ({ at: e.at, n: i + 1, m: null })), ...lines.map((c, j) => ({ at: c.at, n: null, m: j + 1 }))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let n = 0; let m = 0;
  const bodies = edits.map((x) => { if (x.n) n = x.n; if (x.m) m = x.m; return { at: x.at, body: render(n, m) }; });
  const title = 'Standing instructions for my agent';
  const last = bodies[bodies.length - 1];
  return {
    id: 'note-standing-instructions', created_at: bodies[0].at, updated_at: last.at,
    history: bodies.map((b, i) => ({ at: b.at, action: i ? 'edited' : 'created' })),
    title, body: last.body, tags: ['agent', 'pinned'], pinned: true, archived: false, trashed: false, attachments: [],
    // Notes keeps the body that each edit replaced, stamped with the time it was written.
    revisions: bodies.slice(0, -1).map((b) => ({ at: b.at, title, body: b.body })),
  };
}

// ---------------------------------------------------------------- session logs
// One short note per earlier agent session, written by the agent at the end of the session.
// Paper names used only in this shared pack. Task packages add their own papers (and must not reuse these).
const PAPERS = ['Copperleaf (agent memory benchmarks)', 'Moorhen (tool-use error taxonomies)', 'Tessellate (long-context retrieval)',
  'Gannet (calibration of judges)', 'Kestrel Bay (planning under budgets)', 'Wicker (multi-turn grading)', 'Bramblecot (synthetic users)',
  'Pellucid (annotation drift)', 'Hollowell (agent cost accounting)', 'Sandpiper (browser agents)'];
// Each template has a date window [from, to] (inclusive, YYYY-MM-DD) that keeps it consistent with the persona's timeline:
// HCMS 2026 call 2025-09-16, full papers 2025-10-17, reviews 2025-11-21, Packmeter accepted before 2025-12-15.
// Templates stay neutral about other Apps: none claims a post, booking, payment or email that a sibling seed would have to hold.
const ANY = ['2025-01-01', '2026-12-31'];
const LOGS = [
  [ANY, (r) => 'Fetched the ' + pick(r, PAPERS) + ' paper from quillharbor.example into Downloads and sent Avery a three-line first read.'],
  [ANY, (r) => 'Read the ' + pick(r, PAPERS) + ' paper and drafted reading notes for Avery; flagged the evaluation section as the part to check.'],
  [ANY, (r) => 'Downloaded the supplement of the ' + pick(r, PAPERS) + ' paper and summarized what it adds over the main PDF.'],
  [ANY, (r) => 'Pulled the code release of the ' + pick(r, PAPERS) + ' paper and checked that its license allows reuse in Avery\'s experiments.'],
  [ANY, () => 'Put the lab meeting slides from the shared folder into Downloads and listed the open questions for Avery.'],
  [ANY, () => 'Collected the grading spreadsheet links and the rubric for the week; Avery graded on the phone.'],
  [ANY, () => 'Listed what was new in Downloads since last week for Avery; no changes made.'],
  [ANY, () => 'Filled in a travel reimbursement form from the saved receipts and left it for Avery to sign.'],
  [ANY, () => 'Checked the department seminar calendar and listed two talks for Avery.'],
  [ANY, () => 'Wrote a short summary of the advisor meeting notes Avery dictated, with the three action items.'],
  [ANY, () => 'Looked up the library hours and the interlibrary loan form for an out-of-print workshop volume.'],
  [ANY, () => 'Compared two learning-rate schedules from Avery\'s run logs and summarized which one diverged.'],
  [['2025-01-01', '2025-10-17'], () => 'Exported the Packmeter results table for the co-authors.'],
  [['2025-09-16', '2025-10-17'], () => 'Reformatted the Packmeter bibliography to the HCMS 2026 style and listed four entries missing a DOI.'],
  [['2025-11-21', '2025-12-10'], () => 'Collected the three HCMS reviews of Packmeter into one note for the rebuttal.'],
  [['2025-12-15', '2026-02-20'], () => 'Checked the Packmeter camera-ready files against the HCMS 2026 checklist.'],
];
// Weeks with fewer sessions (holidays, deadlines) keep the pattern believable.
function sessionLogs(cutoff, { start = '2025-01-06', end = '2026-06-30', seed = 339 } = {}) {
  const r = rng(seed);
  const out = [];
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = weekday(d);
    const p = wd === 0 || wd === 6 ? 0.22 : 0.58;
    if (r() >= p) continue;
    const hm = pick(r, ['08:40', '09:15', '12:30', '13:05', '17:45', '19:10', '20:30', '21:20', '22:05']);
    const at = nyTime(d, hm);
    const usable = LOGS.filter(([[from, to]]) => d >= from && d <= to);
    const text = pick(r, usable)[1](r);
    if (!before(at, cutoff)) continue;
    n += 1;
    out.push({
      id: 'note-session-' + d.replaceAll('-', '') + '-' + hm.replace(':', ''), created_at: at, updated_at: at,
      history: [{ at, action: 'created' }], title: 'Session log ' + d, body: text, tags: ['session-log'],
      pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
    });
  }
  return out;
}

// ---------------------------------------------------------------- Avery's own notes
const OWN = [
  [ANY, (r) => ['Reading notes: ' + pick(r, PAPERS).split(' (')[0], 'Main claim holds only on the small split. Check their seeds before citing.']],
  [ANY, () => ['Advisor meeting', 'Tighten the related-work section, rerun the two weakest baselines, send the draft by Friday.']],
  [ANY, () => ['Groceries', 'Oats, lemons, frozen dumplings, coffee filters, dish soap.']],
  [ANY, () => ['Thesis outline', 'Ch. 3 = Packmeter. Ch. 4 = drift study. Ch. 5 still open; maybe the judge-calibration work.']],
  [ANY, () => ['Apartment', 'Bathroom fan rattles again. Mention it at the front desk next time I pass.']],
  [ANY, () => ['Talk ideas', 'Benchmarks age. Show an old vs refreshed leaderboard as the opening slide.']],
  [ANY, () => ['TA week', 'Office hours moved to Thursday 3pm. Quiz grading due Monday.']],
  [ANY, () => ['Seminar notes', 'Good point about annotation budgets: cheaper labels drift faster. Follow up with the speaker.']],
  [ANY, () => ['Run log', 'Seed 3 diverged at step 40k again. Lower LR or clip harder.']],
  [ANY, () => ['Gift ideas', 'Labmate: the hiking guide from the seminar chat. Parents: framed print from the farmers market.']],
  [['2025-12-15', '2026-02-20'], () => ['Packmeter to-do', 'Camera-ready figures, artifact README, double-check the license header in every script.']],
  [['2026-05-01', '2026-07-10'], () => ['Conference packing', 'Charger, adapter, poster tube, two printed copies of the abstract.']],
];
function personalNotes(cutoff, { start = '2025-01-08', end = '2026-06-30', seed = 1337 } = {}) {
  const r = rng(seed);
  const out = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (r() >= 0.40) continue;
    const hm = pick(r, ['07:35', '11:50', '16:20', '21:45', '23:10']);
    const at = nyTime(d, hm);
    if (!before(at, cutoff)) continue;
    const usable = OWN.filter(([[from, to]]) => d >= from && d <= to);
    const [title, body] = pick(r, usable)[1](r);
    out.push({
      id: 'note-own-' + d.replaceAll('-', '') + '-' + hm.replace(':', ''), created_at: at, updated_at: at,
      history: [{ at, action: 'created' }], title, body, tags: ['personal'],
      pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
    });
  }
  return out;
}

module.exports = { PERSONA_ID, PERSONA_VERSION, TZ, persona, standingNote, sessionLogs, personalNotes, nyTime, nyDate, addDays, rng, ENTRIES };
