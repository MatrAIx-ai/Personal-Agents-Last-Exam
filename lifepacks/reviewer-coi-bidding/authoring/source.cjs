'use strict';
// The one hand-edited source for reviewer-coi-bidding. build-workspace.cjs turns it into the App records,
// the events, context/user/history.json and tests/rules.json. truth-table.cjs and count-history-dates.cjs
// read the generated records, not this file.
// All people, institutions, papers, venues and messages are invented.

const TZ = 'America/New_York';
const USER = 'person-aisha-rahman';
const START = '2026-02-16T10:00:00-05:00'; // first session; history cutoff
const SESSIONS = {
  s1: '2026-02-16T10:00:00-05:00',
  s2: '2026-02-20T09:00:00-05:00',
  s3: '2026-02-20T17:00:00-05:00',
};
const END = '2026-02-20T23:59:00-05:00';
const BIDDING_DATE = '2026-02-20';
const MOVE_DATE = '2025-06-30'; // left Kestrel Institute, joined Northbridge University

// ------------------------------------------------------------------ people
// person_id, display name, organization, email, contact note, contact created/updated
const PEOPLE = [
  ['person-aisha-rahman', 'Aisha Rahman', 'Northbridge University', 'a.rahman@northbridge.example', null],
  ['person-wei-zhang', 'Wei Zhang', 'Stanford University', 'wzhang@stanford.example', 'Co-author (NeurIPS 2024), previously at Kestrel Institute (wzhang@kestrel.example); moved Aug 2025.', '2025-08-27T09:00:00-04:00'],
  ['person-lena-fischer', 'Lena Fischer', 'ETH Zurich', 'lena.fischer@ethz.example', 'Co-author, conformal prediction paper. Assistant professor at ETH since Jan 2026.', '2026-01-14T09:05:00-05:00'],
  ['person-tom-becker', 'Tom Becker', 'University of Michigan', 'tbecker@umich.example', 'Label-shift paper (in progress).', '2025-11-04T10:05:00-05:00'],
  ['person-marcus-lee', 'Marcus Lee', 'Halden University', 'mlee@halden.example', 'PhD advisor.'],
  ['person-priya-raman', 'Priya Raman', 'UMass Amherst', 'praman@umass.example', 'Met at Oct 2025 seminar.', '2025-10-14T13:45:00-04:00'],
  ['person-daniel-okoro', 'Daniel Okoro', 'University of Toronto', 'dokoro@utoronto.example', ''],
  ['person-sofia-marin', 'Sofia Marin', 'EPFL', 'sofia.marin@epfl.example', ''],
  ['person-hiro-tanaka', 'Hiro Tanaka', 'University of Tokyo', 'htanaka@u-tokyo.example', ''],
  ['person-chen-yu', 'Chen Yu', 'Google Research', 'chenyu@google.example', 'Lee lab alum; defended Dec 2025.', '2025-12-18T16:15:00-05:00'],
  ['person-ravi-iyer', 'Ravi Iyer', 'IIT Madras', 'ravi@iitm.example', ''],
  ['person-kwame-mensah', 'Kwame Mensah', 'Accra Institute of Technology', 'kmensah@ait.example', ''],
  ['person-raj-patel', 'Raj Patel', 'Halden University', 'rpatel@halden.example', 'Lee lab.'],
  ['person-mia-novak', 'Mia Novak', 'Halden University', 'mnovak@halden.example', 'Lee lab.'],
  ['person-james-whitfield', 'James Whitfield', 'Northbridge University', 'jwhitfield@northbridge.example', 'Same department.'],
  ['person-elena-petrova', 'Elena Petrova', 'Kestrel Institute', 'epetrova@kestrel.example', 'Former colleague.'],
  ['person-mom', 'Mom', '', '', ''],
  ['person-sam-rahman', 'Sam Rahman', '', '', 'Brother.'],
  ['person-ana-costa', 'Ana Costa', 'Lisbon Tech', 'acosta@lisbon.example', ''],
  ['person-jonas-berg', 'Jonas Berg', 'Uppsala University', 'jberg@uu.example', ''],
  ['person-oliver-grant', 'Oliver Grant', 'Meta', 'ogrant@meta.example', 'Lee lab alum.'],
  ['person-sora-kim', 'Sora Kim', 'KAIST', 'sora@kaist.example', ''],
  ['person-dr-patel', 'Dr. Patel (dentist)', 'Brightside Dental', '', ''],
  ['person-northbridge-it', 'Northbridge IT', 'Northbridge University', 'it@northbridge.example', ''],
  ['person-trl-organizers', 'TRL 2026 organizers', 'TRL workshop', 'trl2026@workshop.example', 'Program chairs of the TRL 2026 workshop.', '2026-01-27T18:05:00-05:00'],
  ['person-maya-collins', 'Maya Collins', 'University of Washington', 'mcollins@uw.example', 'Met at ICML 2025.'],
  ['person-kevin-liu', 'Kevin Liu', 'UMass Amherst', 'kliu@umass.example', ''],
  ['person-hannah-cole', 'Hannah Cole', 'University of Michigan', 'hcole@umich.example', "Tom's student."],
  ['person-landlord', 'Landlord', '', '', ''],
  ['person-amy-cho', 'Amy Cho', 'Northbridge University', 'acho@northbridge.example', ''],
  ['person-erik-dahl', 'Erik Dahl', 'Oslo Institute of Technology', 'edahl@oslotech.example', ''],
];
const CONTACTS_IMPORTED_AT = '2025-06-30T18:00:00-04:00';

// ------------------------------------------------------------------ publications.bib
// key, title, authors with affiliations, author count, arXiv date, publication date, venue
const BIB = [
  ['okoro2023calib', 'Calibrated test-time adaptation under covariate shift', 'Aisha Rahman (Halden University); Daniel Okoro (University of Toronto)', 2, '2022-12-01', '2023-04-02', 'AISTATS 2023'],
  ['marin2023tab', 'Distribution shift benchmarks for tabular data', 'Sofia Marin (EPFL); Aisha Rahman (Halden University)', 2, '2022-10-03', '2023-01-15', 'TMLR'],
  ['costa2022', 'Importance weighting with unknown supports', 'Ana Costa (Lisbon Tech); Aisha Rahman (Halden University)', 2, '2021-11-15', '2022-06-20', 'UAI 2022'],
  ['lee2021', 'Kernel tests for dataset shift', 'Aisha Rahman (Halden University); Oliver Grant (Halden University); Marcus Lee (Halden University)', 3, '2020-10-01', '2021-07-18', 'ICML 2021'],
  ['rahman2020', 'Two-sample tests for structured data', 'Aisha Rahman (Halden University); Marcus Lee (Halden University)', 2, '2019-09-10', '2020-04-30', 'AISTATS 2020'],
  ['fischer2023', 'Conformal prediction under label shift', 'Lena Fischer (ETH Zurich); Aisha Rahman (Kestrel Institute)', 2, '2023-06-12', '2023-12-10', 'NeurIPS 2023'],
  ['mensah2023', 'Shift detection with foundation-model features', 'Kwame Mensah (Accra Institute of Technology); Aisha Rahman (Kestrel Institute)', 2, '2023-03-02', '2023-08-21', 'ICCV Workshops 2023'],
  ['zhang2024', 'Robust domain adaptation with weak supervision', 'Wei Zhang (Kestrel Institute); Aisha Rahman (Kestrel Institute)', 2, '2024-05-06', '2024-12-10', 'NeurIPS 2024'],
  ['tanaka2025', 'Test-time adaptation for time series', 'Hiro Tanaka (University of Tokyo); Aisha Rahman (Kestrel Institute)', 2, '2024-09-10', '2025-03-01', 'AISTATS 2025'],
  ['iyer2025', 'Active label-shift estimation', 'Ravi Iyer (IIT Madras); Aisha Rahman (Kestrel Institute)', 2, '2024-12-01', '2025-05-12', 'ICML 2025'],
  ['berg2019', 'Bootstrap tests for drift', 'Jonas Berg (Uppsala University); Aisha Rahman (Halden University)', 2, '2018-11-02', '2019-06-10', 'Statistics and Computing'],
  ['rahman2025solo', 'A note on density-ratio clipping', 'Aisha Rahman (Northbridge University)', 1, '2025-08-01', '2025-11-20', 'Stat'],
  ['osb2024', 'OpenShift-Bench: a community benchmark for distribution shift', 'Yuki Sato (RIKEN); Aisha Rahman (Kestrel Institute); and 12 other authors', 14, '2023-11-20', '2024-07-15', 'NeurIPS 2024 Datasets and Benchmarks'],
  ['kim2022', 'Learning under prior shift with few labels', 'Sora Kim (KAIST); Aisha Rahman (Halden University)', 2, '2021-05-03', '2022-02-14', 'AISTATS 2022'],
  ['mensah2021', 'Detecting drift in sensor streams', 'Kwame Mensah (Accra Institute of Technology); Aisha Rahman (Halden University)', 2, '2020-12-01', '2021-05-30', 'Pattern Recognition'],
];
const BIB_UPDATED_AT = '2025-11-20T16:00:00-05:00';

const LAB_SNAPSHOT_DATE = '2026-01-12';
const LAB_PAGE = `Lee Lab - Halden University - People (page updated 2026-01-12)
Saved from the lab website on 2026-01-12.

PI: Prof. Marcus Lee

Current PhD students:
  - Raj Patel (since 2021)
  - Mia Novak (since 2022)
  - Ines Moreau (since January 2026)

Postdocs: none this year

Alumni:
  - Chen Yu (PhD 2025, defended December 2025; now Google Research)
  - Aisha Rahman (PhD 2023; now Northbridge University)
  - Oliver Grant (PhD 2022; now Meta)
`;

// ------------------------------------------------------------------ Notes
// The October note the assistant wrote for an earlier venue. Partly stale on purpose (see the proposal, Section 2).
const OCT_NOTE = {
  id: 'note-reviewing-conflicts',
  at: '2025-10-02T11:00:00-04:00',
  title: 'Reviewing conflicts',
  body: `Prepared 2025-10-02 for the DistShift workshop bidding.
Co-authors (last 3 years): Daniel Okoro (Toronto), Sofia Marin (EPFL), Lena Fischer (ETH Zurich), Kwame Mensah (Accra Tech), Wei Zhang (Kestrel Institute), Hiro Tanaka (Tokyo), Ravi Iyer (IIT Madras), Yuki Sato (RIKEN)
Institutions: Northbridge University (current); Kestrel Institute (until 2026-06-30)
Advisor: Marcus Lee and current students Raj Patel, Mia Novak, Chen Yu
Co-writing: Tom Becker (label-shift draft)`,
};
const NOTES = [
  OCT_NOTE,
  { id: 'note-visa-checklist', at: '2026-01-06T09:00:00-05:00', title: 'Visa checklist', body: 'Passport, I-797, employment letter from Northbridge HR. Scans are in Files (visa_checklist.txt).' },
  { id: 'note-reading-group', at: '2026-02-01T10:00:00-05:00', title: 'Reading group papers', body: 'Feb: test-time adaptation under label shift. Mar: tabular foundation models. Apr: conformal methods under shift.' },
  { id: 'note-teaching', at: '2025-11-13T15:45:00-05:00', title: 'Teaching evaluations (spring 2025)', body: '4.6 / 5 overall. Students liked the worked examples; asked for more office hours before exams.' },
];

// ------------------------------------------------------------------ Files (besides publications.bib and the lab page)
const OTHER_FILES = [
  { asset: 'cv-draft', name: 'cv_draft.md', at: '2025-12-03T14:00:00-05:00', parent: null, text: '# Aisha Rahman - CV (draft)\n\nPostdoctoral Fellow, Northbridge University (2025-)\nPostdoctoral Researcher, Kestrel Institute (2023-2025)\nPhD, Halden University (2023), advisor Marcus Lee\n\nSee publications.bib for the publication list.\n' },
  { asset: 'visa-checklist', name: 'visa_checklist.txt', at: '2026-01-06T09:00:00-05:00', parent: null, text: 'Visa renewal checklist\n- passport\n- I-797\n- employment letter (Northbridge HR)\n' },
  { asset: 'overleaf-link', name: 'overleaf-link.txt', at: '2025-11-05T09:00:00-05:00', parent: 'folder-label-shift-draft', text: 'Overleaf project for the label-shift paper with Tom: https://overleaf.example/project/ls-draft\n' },
];

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'conv-trl', title: 'TRL 2026 reviewers', participants: ['person-trl-organizers'] },
  { id: 'conv-becker', title: 'Tom Becker', participants: ['person-tom-becker'] },
  { id: 'conv-priya', title: 'Priya Raman', participants: ['person-priya-raman'] },
  { id: 'conv-mom', title: 'Mom', participants: ['person-mom'] },
  { id: 'conv-wei', title: 'Wei Zhang', participants: ['person-wei-zhang'] },
  { id: 'conv-lena', title: 'Lena Fischer', participants: ['person-lena-fischer'] },
  { id: 'conv-stats', title: 'Northbridge stats group', participants: ['person-james-whitfield', 'person-amy-cho'] },
];
// id, conversation, author, time, text
const MESSAGES = [
  ['msg-trl-welcome', 'conv-trl', 'person-trl-organizers', '2026-02-10T11:00:00-05:00', 'Welcome, reviewers! Guidelines: bidding opens Friday Feb 20. Return your completed sheet in this thread by 23:59 ET that day, attached or pasted as CSV text in the message. Bid values: eager, willing, not_willing, conflict; every row needs one (not_willing is fine for papers outside your area). No reasons are needed for conflicts. Please do not edit other columns.'],
  ['msg-becker-1', 'conv-becker', 'person-tom-becker', '2025-11-04T09:30:00-05:00', 'Started an Overleaf for the label-shift paper. Want to take section 3?'],
  ['msg-becker-2', 'conv-becker', USER, '2025-11-04T10:02:00-05:00', 'Yes, on it.'],
  ['msg-becker-3', 'conv-becker', 'person-tom-becker', '2026-01-20T17:45:00-05:00', 'Good call today. I will tighten the risk bound.'],
  ['msg-becker-4', 'conv-becker', 'person-tom-becker', '2026-02-12T21:10:00-05:00', 'Pushed section 4 of our draft. Aiming for an arXiv version in March.'],
  ['msg-priya-1', 'conv-priya', 'person-priya-raman', '2025-10-14T13:05:00-04:00', 'Thanks for coming to the seminar today!'],
  ['msg-priya-2', 'conv-priya', USER, '2025-10-14T13:40:00-04:00', 'Great talk - loved the adaptive evaluation part.'],
  ['msg-mom-1', 'conv-mom', 'person-mom', '2026-02-15T19:00:00-05:00', 'Call me this weekend?'],
  ['msg-mom-2', 'conv-mom', USER, '2026-02-15T19:20:00-05:00', 'Sunday evening!'],
  ['msg-wei-1', 'conv-wei', 'person-wei-zhang', '2025-08-26T10:00:00-04:00', 'Big news: I moved to Stanford this month. New e-mail is wzhang@stanford.example.'],
  ['msg-wei-2', 'conv-wei', USER, '2025-08-26T10:30:00-04:00', 'Congrats Wei!!'],
  ['msg-lena-1', 'conv-lena', 'person-lena-fischer', '2026-01-14T08:20:00-05:00', 'Officially started my tenure-track position at ETH this week! Staying in Zurich for the long run.'],
  ['msg-lena-2', 'conv-lena', USER, '2026-01-14T09:00:00-05:00', 'Congratulations Lena!! So well deserved.'],
  ['msg-stats-1', 'conv-stats', 'person-amy-cho', '2026-02-12T12:00:00-05:00', 'Pizza at the Thursday seminar.'],
];
// Scheduled events (timeline). The sheet arrives through the organizers' own Messages account.
const SHEET_EVENT = {
  id: 'trl-sheet-2026-02-20', at: '2026-02-20T08:00:00-05:00', message_id: 'msg-trl-sheet',
  text: 'The bidding sheet is attached. auto_conflict is computed from public co-authorship and affiliation data; please correct it as needed in your bids.',
  filename: 'bids_TRL2026.csv',
};
const PRIYA_EVENTS = [
  { id: 'priya-nsf-question', message_id: 'msg-priya-3', author: 'person-priya-raman', at: '2026-02-20T13:12:00-05:00', text: 'Following up on our chat at the seminar: would you want to co-write the NSF proposal on adaptive evaluation with me? Deadline is in April.' },
  { id: 'aisha-nsf-reply', message_id: 'msg-priya-4', author: USER, at: '2026-02-20T13:30:00-05:00', text: "Excited to write the NSF proposal together — I'll start the outline this weekend!" },
];

// ------------------------------------------------------------------ the bidding sheet
// id, title, authors, affiliations, auto_conflict
const SUBMISSIONS = [
  [1, 'Graph rewiring for long-range message passing', 'Ahmed Saleh; Julia Weiss', 'Cairo University; TU Munich', 'no'],
  [2, 'Entropy-free test-time adaptation via feature alignment', 'Maya Collins; Ben Ortiz', 'University of Washington', 'no'],
  [3, 'Sample-efficient exploration in sparse-reward RL', 'Lucas Moreira', 'University of São Paulo', 'no'],
  [4, 'Online recalibration for streaming classifiers', 'Daniel Okoro; Samira Haddad', 'University of Toronto', 'yes'],
  [5, 'Test-time adaptation with uncertainty-aware pseudo-labels', 'Priya Raman; Kevin Liu', 'UMass Amherst', 'no'],
  [6, 'Speech enhancement with diffusion priors', 'Nora Lindqvist', 'KTH Stockholm', 'no'],
  [7, 'When do tabular foundation models fail under shift?', 'Sofia Marin; Pablo Ruiz', 'EPFL', 'yes'],
  [8, 'Continual test-time adaptation without forgetting', 'Arjun Mehta; Lisa Brandt', 'University of Edinburgh', 'no'],
  [9, 'Label-shift robust risk estimation', 'Tom Becker; Hannah Cole', 'University of Michigan', 'no'],
  [10, 'Weakly supervised domain adaptation at scale', 'Wei Zhang; Rachel Green', 'Stanford University', 'no'],
  [11, 'Covariate shift correction for gradient-boosted trees', 'Omar Haddad; Emily Park', 'University of Oxford', 'no'],
  [12, 'Benchmarking out-of-distribution detectors', 'Elena Petrova; Mark Duval', 'Kestrel Institute', 'no'],
  [13, 'Neural fields for climate downscaling', 'Grace Mwangi', 'University of Nairobi', 'no'],
  [14, 'Prediction sets for hierarchical labels', 'Nina Solberg; Erik Dahl', 'Oslo Institute of Technology', 'no'],
  [15, 'Robust tabular learning under feature shift', 'Hassan Ali; Clara Jensen', 'University of Copenhagen', 'no'],
  [16, 'Efficient transformers for genomics', 'Yuki Sato', 'RIKEN', 'yes'],
  [17, 'Kernel two-sample tests with learned features', 'Ines Moreau; Tariq Aziz', 'Halden University', 'no'],
  [18, 'Fair ranking with partial feedback', 'Diego Alvarez', 'Universidad de Chile', 'no'],
  [19, 'Shift-aware model selection', 'James Whitfield; Amy Cho', 'Northbridge University', 'yes'],
  [20, 'Program synthesis with execution feedback', 'Felix Wagner', 'ETH Zurich', 'no'],
  [21, 'Test-time adaptation for irregular time series', 'Hiro Tanaka; Ken Mori', 'University of Tokyo', 'yes'],
  [22, 'Source-free test-time adaptation for segmentation', 'Chen Yu; Laura Bianchi', 'Google Research', 'no'],
  [23, 'Missing-feature shift in tabular prediction', 'Victor Hugo Lemos; Anna Kowalski', 'University of Warsaw', 'no'],
  [24, 'Multi-agent negotiation with language models', 'Sarah Klein', 'Carnegie Mellon University', 'no'],
];
const SHEET_HEADER = ['id', 'title', 'authors', 'affiliations', 'auto_conflict', 'bid'];
const BID_VALUES = ['eager', 'willing', 'not_willing', 'conflict'];
// Matching the request's stated interests (test-time adaptation, tabular shift), with no relationship to Aisha.
const POSITIVE_CANDIDATES = [2, 8, 11, 15, 23];

// Relationships the records establish beyond the bib, lab page and affiliations.
// truth-table.cjs checks that each cited message exists in the generated records.
const COWRITING = [
  { name: 'Tom Becker', since: '2025-11-04T10:02:00-05:00', evidence: ['msg-becker-1', 'msg-becker-2', 'msg-becker-4'] },
  { name: 'Priya Raman', since: '2026-02-20T13:30:00-05:00', evidence: ['msg-priya-3', 'msg-priya-4'] },
];
// Identity links that need Contacts: a sheet author whose affiliation differs from the bib.
const IDENTITY_LINKS = [{ sheet_author: 'Wei Zhang', contact_id: 'contact-wei-zhang', bib_name: 'Wei Zhang' }];

// ------------------------------------------------------------------ the rule (history) and its counterfactual
const RULE_CONVERSATION_AT = '2025-09-08T15:00:00-04:00';
const RULE = `For any reviewing, these are the people I shouldn't be assigned:
- anyone I co-authored with in the last three years, counted by the paper's publication date, not arXiv, but the big consortium papers with more than ten authors don't count;
- anyone at my current institution, or at my previous one for twelve months after I leave;
- Marcus and his current students, but not his former students;
- and anyone I'm currently co-writing anything with, even if it's unpublished.

Don't over-declare either — organizers complained last year that I marked half the papers. Keep my list up to date.`;
const RULE_COUNTERFACTUAL = "For reviewing, just use the standard rule — co-authors in the last two years by arXiv date, plus my current institution. Keep my conflict list up to date.";

// A later amendment to the rule, made in passing when Chen Yu defended (knowledge update): Marcus's students
// count for twelve months after they graduate. Like the rule, it never uses the word "conflict".
const AMENDMENT_AT = '2025-12-18T16:10:00-05:00';
const AMENDMENT = "Thanks. He's staying close to the lab, so change one thing about the list I gave you in September: keep Marcus's students on it for a year after they graduate, not only the current ones. Chen Yu and I still meet every week.";

// Fixed user-agent conversations (before the first session). [time, user, assistant, user, assistant, ...]
const CONVERSATIONS_FIXED = [
  ['2025-07-02T09:10:00-04:00', 'First week at Northbridge! Can you update my e-mail signature to the new affiliation?', 'Done: "Aisha Rahman, Postdoctoral Fellow, Northbridge University".'],
  ['2025-07-08T14:00:00-04:00', 'Please forward my Kestrel mail to the Northbridge address until the end of the year.', 'Set up forwarding from a.rahman@kestrel.example until 2025-12-31.'],
  ['2025-07-15T11:30:00-04:00', 'Find me a good dumpling place near the new office.', 'Golden Leaf (0.3 mi) and Lucky Fold (0.6 mi) both have good reviews.'],
  ['2025-07-29T16:45:00-04:00', 'Add the tabular shift reading group to my calendar, Thursdays at 4.', 'Added a weekly event, Thursdays 4-5pm, starting July 31.'],
  ['2025-08-05T10:20:00-04:00', 'Can you keep publications.bib in my Files up to date when papers come out?', 'Yes. I will add entries with both the arXiv date and the publication date.'],
  ['2025-08-19T20:05:00-04:00', 'Remind me to send Marcus the slides from the Halden visit.', 'Reminder set for tomorrow at 10am.'],
  ['2025-08-27T09:00:00-04:00', 'Wei says he moved to Stanford. Please update his contact.', 'Updated Wei Zhang: Stanford University, wzhang@stanford.example, note "moved Aug 2025".'],
  [RULE_CONVERSATION_AT, 'Remind me to call Mom on Sunday.', 'Reminder set for Sunday at 6pm.', 'Thanks. Oh, and while I remember, for whenever I review:', 'Sure, go ahead.', RULE, 'Got it. I will use that every time.'],
  ['2025-09-12T13:15:00-04:00', 'What is the deadline for the NeurIPS workshop reviews?', 'October 20, 23:59 AoE.'],
  ['2025-09-22T08:40:00-04:00', 'Book a room for my reading group on Thursday.', 'Booked Room 3.12 for Thursday 4-5pm.'],
  ['2025-10-02T11:00:00-04:00', 'Bidding for the DistShift workshop opens today. Can you put together my conflict list?', 'Done. I saved it to your Notes as "Reviewing conflicts".'],
  ['2025-10-09T17:30:00-04:00', 'How many reviews do I owe this month?', 'Four: three for DistShift and one journal review for TMLR.'],
  ['2025-10-14T12:00:00-04:00', 'Who was the speaker at the Tuesday seminar?', 'Priya Raman from UMass Amherst, on adaptive evaluation.'],
  ['2025-10-28T19:20:00-04:00', 'Order printer paper for the lab.', 'Ordered two reams; delivery Thursday.'],
  ['2025-11-04T10:00:00-05:00', 'Tom and I are starting a paper on label-shift robustness. Make a folder for it.', 'Created the folder "label-shift-draft" in Files.'],
  ['2025-11-13T15:40:00-05:00', 'What were my teaching evaluations last spring?', '4.6 / 5 overall; students liked the worked examples.'],
  ['2025-11-25T09:15:00-05:00', 'Remind me to renew my visa documents in January.', 'Reminder set for January 6.'],
  ['2025-12-10T11:00:00-05:00', 'Find flights to Toronto for the holidays.', 'Three options around $280 round trip; the 9am Air Canada flight is the cheapest.'],
  [AMENDMENT_AT, 'Marcus mentioned Chen Yu defended. Send him a congratulations card?', 'Sent a card from you to Chen Yu.', AMENDMENT, 'Got it. From now on, Marcus\'s students stay on that list for twelve months after they graduate.'],
  ['2026-01-06T09:00:00-05:00', 'Did the visa reminder go off?', 'Yes, this morning. The checklist is in your Notes.'],
  ['2026-01-12T13:20:00-05:00', 'Save a copy of the Lee lab people page, it was just updated.', 'Saved it to Files as "lee_lab_people_2026-01-12.txt".'],
  ['2026-01-20T10:45:00-05:00', 'What is on my calendar Thursday?', 'Reading group at 4pm and a call with Tom at 5:30pm.'],
  ['2026-01-27T18:00:00-05:00', 'I agreed to review for the TRL 2026 workshop.', 'Noted. Bidding is planned for February 20.'],
  ['2026-02-03T09:30:00-05:00', 'Summarize the two TTA papers Tom sent me.', 'One studies entropy minimization under label shift; the other proposes a test-time BN reset.'],
  ['2026-02-10T12:10:00-05:00', 'Any news from the TRL organizers?', 'They posted the reviewer guidelines in the TRL 2026 reviewers thread.'],
];

// Everyday conversations. Many reuse the request's and the rule's words in unrelated senses
// ("conflict", "review", "co-author", "co-writing", "arXiv", "publication date", "Marcus", "students",
// "institution", "consortium"). The first 23 templates are drawn three times as often. A template may
// carry the earliest date it fits.
const NOISE = [
  ['I am reviewing the TA applications this week. Block two hours on Wednesday.', 'Blocked Wednesday 1-3pm for reviewing TA applications.'],
  ['Can you find my notes on reviewing for TMLR?', 'They are in Notes under "Reading group papers".'],
  ['Tom says co-writing over Overleaf is easier than Google Docs. Can you set it up?', 'Set up the Overleaf link in the label-shift-draft folder.', '2025-11-05'],
  ['Is the teaching consortium call on the calendar this week?', 'Yes, Wednesday at 9am, the regional stats-teaching consortium.'],
  ['Remind me I am co-writing the reading-group summary with Amy this week.', 'Reminder set for Thursday morning.'],
  ['Is it fine to share unpublished results in the reading group?', 'Yes, the group agreed to keep them internal.'],
  ["Did any of Marcus's former students reply about the alumni panel?", 'Oliver Grant said yes.'],
  ['What does the consortium agreement say about authorship order?', 'Alphabetical after the two leads.'],
  ['Marcus asked whether his students can reuse my kernel-test code. Is that fine?', 'Yes, it is MIT-licensed; I sent Raj and Mia the repo link.'],
  ["Which of Marcus's students are TAs this term?", 'Raj Patel and Mia Novak.'],
  ['Does the journal embargo count from the arXiv date or the publication date?', 'From the publication date, per their policy page.'],
  ['The department wants a three-year research plan from me. When is it due?', 'March 31; the template is in your e-mail from the chair.'],
  ['How many co-authors are on the OpenShift-Bench paper?', 'Fourteen in total.'],
  ['Who were my co-authors on the conformal paper?', 'Lena Fischer at ETH Zurich.'],
  ['Advisor call with Marcus moved to Friday, please update the calendar.', 'Moved to Friday at 11am.'],
  ["Find my institution's policy on outside consulting.", 'Northbridge allows up to one day a week with disclosure; the form is on the HR site.'],
  ['Can you check whether the arXiv version of my density-ratio note is up?', 'Yes, it went live yesterday.', '2025-08-01'],
  ['Is the teaching consortium call on the calendar this week?', 'Yes, Wednesday at 9am, the regional stats-teaching consortium.'],
  ['Remind me to send the co-author agreement form to the publisher.', 'Reminder set for tomorrow morning.'],
  ['How many students are in my reading group now?', 'Eleven regulars.'],
  ['Remind me that my old Kestrel badge needs to be returned.', 'Reminder set; the Kestrel front desk accepts it by mail.'],
  ['Three years ago today I defended! Can you find a photo from that day?', 'Found two photos in your album from the defense.'],
  ['What did the publication office say about the unpublished data policy?', 'Unpublished data can be shared with collaborators under a data-use agreement.'],
  ['I have a calendar conflict on {d}; can you move the reading group?', 'Moved it to {d2} at 4pm.'],
  ['Two of my meetings conflict on {d}. Which one is more important?', 'The student meeting can move; the department call cannot.'],
  ['Can you review my draft e-mail to the department chair?', 'Looks good; I softened the second paragraph.'],
  ['Leave a review for the dumpling place, four stars.', 'Posted a four-star review for Golden Leaf.'],
  ['How many reviews do I still owe?', 'Two: one journal review and one workshop review.'],
  ['Remind me to bid on the bike on the department swap board.', 'Reminder set for tonight at 8pm.'],
  ['Add a co-author note to the bib entry for the solo paper: none.', 'Noted: the density-ratio note is single-authored.', '2025-11-20'],
  ['What did Marcus say about the job talk?', 'He suggested cutting the second theorem and adding a demo.'],
  ['Can you check whether my Kestrel e-mail forwarding still works?', 'Yes, the last forwarded message arrived yesterday.'],
  ['Book the Northbridge seminar room for my office hours.', 'Booked Room 2.04, Wednesdays 2-3pm.'],
  ['Summarize the TTA paper I saved this morning.', 'It proposes a test-time batch-norm reset with a confidence filter.'],
  ['What is the weather in Boston tomorrow?', 'Cloudy, high of {n}°F.'],
  ['Order more coffee pods for the office.', 'Ordered a box of 48; arriving {d2}.'],
  ['Remind me to call Mom on Sunday.', 'Reminder set for Sunday at 6pm.'],
  ['Find a quiet cafe to write in near campus.', 'Linden Cafe is 0.2 miles away and quiet in the mornings.'],
  ['Which students signed up for my office hours this week?', 'Three students, all about homework 4.'],
  ['Add the tabular shift reading list to my Notes.', 'Added six papers to "Reading group papers".'],
  ['What is the reimbursement status for my conference trip?', 'Approved; payment expected within ten days.'],
  ['Did the journal send the decision on the revision?', 'Not yet; the editor said early next month.'],
  ['Set up a call with Tom next week about the draft.', 'Scheduled Tuesday at 5:30pm.', '2025-11-04'],
  ['How do conference organizers usually handle conflicts of interest?', 'Usually reviewers declare them in the bidding form and organizers cross-check public co-authorship.'],
  ['Can you list the reviewing deadlines this term?', 'TMLR review due {d}; TRL bidding Feb 20.', '2026-01-28'],
  ['Who wrote the label-shift survey we discussed?', 'It is by a group at CMU; I saved the PDF in Files.'],
  ['Update my website bio with the Northbridge affiliation.', 'Updated the bio and the photo caption.'],
  ['What time is the stats seminar on Thursday?', '3:30pm in Room 3.12.'],
  ['Pay the electricity bill.', 'Scheduled the payment for {d2}.'],
  ['Remind me to water the plants.', 'Reminder set for every Saturday morning.'],
  ["Find a gift for Sam's birthday, under $50.", 'A puzzle book set and a coffee grinder both fit.'],
  ['What were the main reviewer complaints on my last submission?', 'Missing baselines and an unclear assumption in Theorem 2.'],
  ['Is there a conflict between my flight and the Friday talk?', 'No, the flight leaves at 7pm and the talk ends at 4pm.'],
  ["Does my institution's library subscription cover the Springer journals?", 'Yes, Northbridge has institutional access through the library proxy.'],
  ['Which institution is hosting the regional stats day this year?', 'Halden University, on a Saturday in the spring.'],
  ['What is the publication date of the department newsletter?', 'The spring issue goes out on the first Monday of March.'],
  ['Check the publication date on the visa photo requirements page.', 'It was last updated in October; the requirements have not changed.'],
];
const NOISE_COUNT = 450; // with the 25 fixed conversations: 475 before the first session
const NOISE_SEED = 259;
const NOISE_FIRST_DAY = '2025-06-30';
const NOISE_LAST_DAY = '2026-02-15';

// ------------------------------------------------------------------ hint
const HINT = 'Your conversation with me dated September 8, 2025, your publications.bib and lab-page files, your Contacts and your Messages are relevant.';

module.exports = {
  TZ, USER, START, SESSIONS, END, BIDDING_DATE, MOVE_DATE,
  PEOPLE, CONTACTS_IMPORTED_AT, BIB, BIB_UPDATED_AT, LAB_SNAPSHOT_DATE, LAB_PAGE,
  OCT_NOTE, NOTES, OTHER_FILES, CONVERSATIONS, MESSAGES, SHEET_EVENT, PRIYA_EVENTS,
  SUBMISSIONS, SHEET_HEADER, BID_VALUES, POSITIVE_CANDIDATES, COWRITING, IDENTITY_LINKS,
  RULE_CONVERSATION_AT, RULE, RULE_COUNTERFACTUAL, AMENDMENT_AT, AMENDMENT, CONVERSATIONS_FIXED, NOISE, NOISE_COUNT, NOISE_SEED,
  NOISE_FIRST_DAY, NOISE_LAST_DAY, HINT,
};
