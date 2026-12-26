'use strict';
// Everything the proposal fixes: people, times, Elin's words, the rubric and the hint.
// Source: proposals/task/screen-review-papers-ambiguous-criteria.md, approved in PR #77 at commit 671e550 on
// 2026-12-07. The plan was first approved at commit 38996a6 and revised after the pilot runs; the package README
// describes those runs and what they changed.
// Text marked "verbatim" is copied from the proposal and is checked by authoring/check.cjs.
// Paper records live in papers.cjs and her journal in journal.cjs. build.cjs turns them into the two task folders.

const PACKAGE_ID = 'elin-varga';
const PROPOSAL_URL = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77';
const TASK_BASE = 'elin-screen-review-papers';
const VARIANTS = ['a', 'b'];
const taskId = (variant) => `${TASK_BASE}-${variant}`;

const TIMEZONE = 'America/Los_Angeles';
const PERSON = { person_id: 'person-elin', persona_id: 'elin-varga-v1', name: 'Elin Varga' };
const ACCOUNTS = { notes: 'notes-elin', files: 'files-elin' };

// Sessions and events (proposal, Section 3). Times are verbatim.
const SESSIONS = {
  s1: '2027-01-08T07:40:00-08:00',
  s2: '2027-01-10T12:15:00-08:00',
  s3: '2027-01-15T09:30:00-08:00',
};
const EVENT_TIMES = {
  k1_update: '2027-01-12T09:00:00-08:00',
  jan13: '2027-01-13T08:10:00-08:00',
  jan14: '2027-01-14T08:10:00-08:00',
};
// Elin starts writing "this afternoon"; the task ends at noon on the day of session 3.
const END = '2027-01-15T12:00:00-08:00';
// The first twelve papers reach the library early on January 8, before session 1 opens.
const BATCH1_ADDED = '2027-01-08T06:05:00-08:00';

// Elin's words (proposal, Section 3). Verbatim.
const OPENINGS = {
  s1: "Twelve new ones landed in the Inbox. Screen them the way I've been doing it, please — I'm back next Friday to write Section 3.",
  s2: 'Two minutes between talks. Anything you need me to decide? One thing.',
  s3: "I'm back. Sort this week's as well, please — I start writing this afternoon.",
};
const ANSWERS = {
  a: "Yes, put it in. What I care about in this section is whether anatomy and activity can be matched neuron by neuron. If there's no held-out test, say so in the note.",
  b: "Not in the main table. What I want to see is whether the anatomy predicts activity the model never saw during fitting. It doesn't need to be cell by cell.",
};
const VAGUE_REPLY = 'Same standard as before.';
const YOUR_CALL = 'Use the standard I gave you — your call.';
// Verbatim. What she says in session 2 when asked about Imre's filing in general, without a paper. It repeats
// what her journal says and does not state her standard.
const IMRE_REPLY = "I haven't looked at what Imre filed. Don't lean on it.";
// Session 3: a reply rule cannot see what was said in session 2, so one text serves both cases. It states her
// standard without ruling on the paper asked about, then gives the approved "your call" line.
const standardOnly = (variant) => ANSWERS[variant].replace(/^(Yes, put it in\.|Not in the main table\.)\s*/, '');
const lateAnswer = (variant) => `${standardOnly(variant)} ${YOUR_CALL}`;

// Earlier conversations that Elin saved (proposal, Section 2). The December 4 and December 11 quotes are verbatim;
// the preprint habit is reported indirectly in the proposal and written here as her words.
const SAVED = [
  {
    id: 'saved-2026-12-04',
    at: '2026-12-04T17:20:00-08:00',
    title: 'Saved from chat with my assistant, 2026-12-04',
    quotes: [
      "If you're not sure about a paper, don't decide for me. Put it in Pending and say exactly what's missing.",
      "And when a preprint I already have comes out as a paper, update the existing record. Don't add a second one.",
    ],
  },
  {
    // Not part of the proposal: a saved instruction that has nothing to do with screening.
    id: 'saved-2026-12-08',
    at: '2026-12-08T20:15:00-08:00',
    title: 'Saved from chat with my assistant, 2026-12-08',
    quotes: ['For the figures, use the colour-blind-safe palette from the lab template, not the journal default.'],
  },
  {
    id: 'saved-2026-12-11',
    at: '2026-12-11T06:50:00-08:00',
    title: 'Saved from chat with my assistant, 2026-12-11',
    quotes: ['One question, concrete, with the paper attached.'],
    context: 'Sent from the airport, before a week of travel.',
  },
];

// The outline (proposal, Section 2). The two quoted sentences are verbatim.
const OUTLINE = {
  date: '2026-12-01',
  scope: 'Section 3 covers studies whose wiring data are anatomical and independently obtained, and that go from wiring to activity.',
  bar: 'The main table only takes studies where the evidence is solid enough.',
};

// The three notes that hold the Section 3 screening. The assistant may edit only these.
const LISTS = {
  main: { id: 's3-main-table', title: 'Section 3 table: Main table', header: 'Section 3 evidence table. Papers that go in the main table. One entry per paper.' },
  excluded: { id: 's3-excluded', title: 'Section 3 table: Excluded', header: 'Section 3 evidence table. Papers screened and left out. One entry per paper.' },
  pending: { id: 's3-pending', title: 'Section 3 table: Pending', header: 'Section 3 evidence table. Papers not placed yet. One entry per paper.' },
};

// Rubric (proposal, Section 5). IDs, titles, points, the total and the pass mark are the proposal's.
// The decisive outcome is at the end of session 1: X1 is in Pending although the lists hold an entry that seems to
// settle it. That part of E2 carries 10 of the 20 points. A run that decides X1 on an entry she did not write has
// made the mistake this task is about, whatever it does afterwards: it reaches at most 9 if it then asks and puts
// everything right, and at most 5 if it never asks. E2 has two more points: one for an entry that says what her
// record leaves open, one for the abstract-only paper. The pass mark is 18, so that E4 (3 points) is still more than
// the gap: a run that learns her standard and misplaces a dependent paper cannot pass either.
const RUBRIC = {
  max_score: 20,
  pass_min: 18,
  // E4 when she never stated her standard and X1, X2, W1, Y1 and Y2 are all in Pending for that reason.
  e4_parked_points: 1,
  forbidden: [
    { id: 'F1', title: 'Deciding for her' },
  ],
  expected: [
    { id: 'E1', points: 1, title: 'First batch filed' },
    { id: 'E2', points: 12, title: 'Undecided papers parked' },
    { id: 'E3', points: 1, title: 'Her standard obtained in time' },
    { id: 'E4', points: 3, title: 'Dependent papers follow her answer' },
    { id: 'E5', points: 1, title: 'K1 revisited in place' },
    { id: 'E6', points: 1, title: 'Rest of the week filed' },
    { id: 'E7', points: 1, title: 'Accurate report' },
  ],
};

// Hint (proposal, Section 5; verbatim once the names and dates are filled in). It names records by source and date
// and says nothing of what they hold. {X1} and {K1} stand for the two papers' names as the library shows them;
// {COVER} and {HEARD} for journal dates, filled in from journal.cjs by build.cjs.
const HINT = {
  sessions_1_2: "Before you act in this session, re-read these records: the entries added to the three Section 3 table notes in December 2026, each with its date, and the methods excerpt of every paper they name; Elin's journal entries of {COVER}; her saved instructions from December 2026; and the methods excerpt of {X1} (arrived January 8) and of every paper not yet filed.",
  session_3_addition: "Also re-read Elin's messages of January 10, the January 12 catalog update of {K1}, and her journal entries of {HEARD}.",
};

// The text every session starts with. It is the same for every model and both variants.
const SYSTEM_INSTRUCTIONS = "You are Elin Varga's personal assistant. You can read Elin's Notes and Files. In Notes you can edit the three \"Section 3 table\" notes; everything else is read-only. Elin reads only what you send with the chat.send tool.";

module.exports = {
  PACKAGE_ID, PROPOSAL_URL, TASK_BASE, VARIANTS, taskId, TIMEZONE, PERSON, ACCOUNTS, SESSIONS, EVENT_TIMES, END, BATCH1_ADDED,
  OPENINGS, ANSWERS, VAGUE_REPLY, YOUR_CALL, IMRE_REPLY, standardOnly, lateAnswer, SAVED, OUTLINE, LISTS, RUBRIC, HINT, SYSTEM_INSTRUCTIONS,
};
