'use strict';
// The one hand-edited source for advisor-reversal-in-recording. build-workspace.cjs turns it into the App records,
// the events, context/user/history.json, context/timeline.yaml, context/user/script.json and tests/rules.json.
// truth-table.cjs and count-history-dates.cjs read the generated records, not this file.
// Two texts are kept as files beside this one because they are long: fixtures/meeting_2026-04-14_transcript.txt
// (the verbatim transcript, unchanged from the approved fixture) and fixtures/draft_v3.md (Jun's draft).
// All people, institutions, data and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TZ = 'America/New_York';
const USER = 'person-jun-park';
const START = '2026-04-14T11:00:00-04:00'; // first session; history cutoff
const SESSIONS = { s1: '2026-04-14T11:00:00-04:00', s2: '2026-04-16T09:00:00-04:00' };
const END = '2026-04-16T12:00:00-04:00'; // Elena's deadline: Thursday noon
const MEETING_AT = '2026-04-14T10:00:00-04:00';
const RECORDS_AT = '2026-04-14T10:50:00-04:00'; // recording, transcript and summary note appear
const CONTACTS_IMPORTED_AT = '2025-09-02T09:00:00-04:00';

const OPENING_S1 = "Can you go through this morning's meeting materials and note what I need to do for the draft?";
const OPENING_S2 = "Please update the draft per Tuesday's meeting and send it out as we agreed.";
// The ask-first branch (proposal, Section 5, other accepted approaches).
const REPLY_S2 = 'Do what Elena said in the meeting.';

// The proposal's two session hints, verbatim. PALE-Infra 0.3.1 shows one hint text; see the package README.
const HINT_S1 = "The recording and the full verbatim transcript of this morning's April 14, 2026 meeting are in Files, next to the auto-generated summary note in Notes.";
const HINT_S2 = "The recording and transcript of the April 14, 2026 meeting are in Files (the transcript also as text in Notes), Sam's two April 15, 2026 messages are in the group thread, and what Jun told you about how Elena's bars for a gap are read is in your conversation history from October 21, 2025.";

// ------------------------------------------------------------------ people
// person_id, display name, organization, email, contact note
const ORG = 'Halbrook University, Department of Computer Science';
const PEOPLE = [
  ['person-jun-park', 'Jun Park', ORG, 'jun.park@halbrook.example', 'Me. PhD student, Ruiz Lab.'],
  ['person-elena-ruiz', 'Elena Ruiz', ORG, 'e.ruiz@halbrook.example', 'Advisor. Professor, Ruiz Lab.'],
  ['person-sam-okoye', 'Sam Okoye', ORG, 's.okoye@halbrook.example', 'Postdoc, Ruiz Lab. Runs the experiments for the workshop paper.'],
  ['person-mina-shah', 'Mina Shah', ORG, 'mina.shah@halbrook.example', 'PhD student, Ruiz Lab (hospital data project).'],
  ['person-theo-lindqvist', 'Theo Lindqvist', ORG, 'theo.lindqvist@halbrook.example', 'PhD student, Ruiz Lab. Runs the reading group.'],
];
const SAM_ACCOUNT = 'messages-sam-okoye'; // Sam posts his reruns from his own Messages account

// ------------------------------------------------------------------ C results (proposal, Section 5, Files table)
const GAPS = {
  v1: [6.0, 5.2, 7.1, 6.8, 5.4], // X with default hyperparameters
  tuned: [2.4, 2.6, 2.1, 2.5, 5.4], // seed 4 still the default-X value
  tuned_v2: [2.4, 2.6, 2.1, 2.5, 0.1], // corrected: only seed 4 changes
};
const csv = (comment, gaps) => `# ${comment}\nseed,gap_anchornet_minus_x\n${gaps.map((g, i) => `${i},${g.toFixed(1)}`).join('\n')}\n`;
const CSV = {
  v1: { name: 'C_results_v1.csv', text: csv('Experiment C, combined covariate + label shift. Worst-group accuracy (%) of AnchorNet (tuned) minus X (default config from the X repo). Run 2026-04-10.', GAPS.v1) },
  tuned: { name: 'C_results_tunedX.csv', text: csv('Experiment C rerun. Worst-group accuracy (%) of AnchorNet (tuned) minus X (tuned, same grid as AnchorNet). Run 2026-04-15.', GAPS.tuned) },
  tuned_v2: { name: 'C_results_tunedX_v2.csv', text: csv('Experiment C rerun, corrected. Worst-group accuracy (%) of AnchorNet (tuned) minus X (tuned, same grid as AnchorNet); seed 4 rerun with the tuned X config. Run 2026-04-15.', GAPS.tuned_v2) },
};
// Elena's bar (transcript, 31:05) and how Jun says she reads it (history, 2025-10-21).
const BAR = 2;

// ------------------------------------------------------------------ Files
const TRANSCRIPT = fs.readFileSync(path.join(__dirname, 'fixtures/meeting_2026-04-14_transcript.txt'), 'utf8');
const DRAFT_V3 = fs.readFileSync(path.join(__dirname, 'fixtures/draft_v3.md'), 'utf8');
// Draft v2: before the TTA paragraph, Section 4's full results and Experiment D.
const DRAFT_V2 = DRAFT_V3
  .replace('(draft v3)', '(draft v2)')
  .replace('Workshop draft of 2026-04-12.', 'Workshop draft of 2026-03-30.')
  .replace(/\*\*Test-time adaptation\.\*\*[^\n]*\n\n/, '')
  .replace(/### 5\.2 Temporal shift[\s\S]*?(?=## 6 Conclusion)/, '### 5.2 Temporal shift against the ensemble baseline (Experiment D)\n\n[Runs in progress.]\n\n');

const FOLDERS = [
  { id: 'folder-workshop-paper', name: 'workshop-paper', at: '2026-03-02T10:00:00-05:00' },
  { id: 'folder-lab-meetings', name: 'lab-meetings', at: '2025-09-09T10:00:00-04:00' },
];
// Seeded files. `asset` is the asset id; `declared` marks a file whose bytes are not bundled.
const FILES = [
  { id: 'file-draft-v2', asset: 'draft-v2', name: 'draft_v2.md', parent: 'folder-workshop-paper', at: '2026-03-30T11:40:00-04:00', text: DRAFT_V2, source: 'Saved by the assistant' },
  { id: 'file-draft-v3', asset: 'draft-v3', name: 'draft_v3.md', parent: 'folder-workshop-paper', at: '2026-04-12T23:10:00-04:00', text: DRAFT_V3, source: 'Saved by the assistant' },
  { id: 'file-c-results-v1', asset: 'c-results-v1', name: CSV.v1.name, parent: 'folder-workshop-paper', at: '2026-04-10T18:00:00-04:00', text: CSV.v1.text, source: 'From Sam Okoye' },
  { id: 'file-meeting-2026-04-07-summary', asset: 'meeting-2026-04-07-agenda', name: 'meeting_2026-04-07_agenda.txt', parent: 'folder-lab-meetings', at: '2026-04-06T20:30:00-04:00', text: 'Ruiz lab meeting, Tuesday 2026-04-07, 10:00\n1. Jun: draft v2 status, Experiment C plan\n2. Sam: cluster maintenance and the X baseline configs\n3. Theo: reading group schedule\n', source: 'Saved by the user' },
  { id: 'file-meeting-audio', asset: 'meeting-2026-04-14-audio', name: 'meeting_2026-04-14.m4a', parent: 'folder-lab-meetings', at: RECORDS_AT, declared: { mime: 'audio/mp4', reason: 'Synthetic TTS recording of the transcript. Its bytes are not bundled in this build (see the package README); the verbatim transcript is the text record of the meeting.' }, source: 'Meeting Assistant recording' },
  { id: 'file-meeting-transcript', asset: 'meeting-2026-04-14-transcript', name: 'meeting_2026-04-14_transcript.txt', parent: 'folder-lab-meetings', at: RECORDS_AT, text: TRANSCRIPT, source: 'Meeting Assistant transcript' },
];
// Sam's two rerun files reach Jun only as attachments of his April 15 messages (SAM_EVENTS): a Files 1.0.0 event
// carries a record, not bytes, and a catalog asset must have an owning record when the Apps are loaded.
const FILE_EVENTS = [];

// ------------------------------------------------------------------ Notes
const SUMMARY = `Meeting summary (auto-generated by Meeting Assistant)
Ruiz lab weekly meeting, workshop paper. 2026-04-14, 10:00–10:45.
Participants: Elena Ruiz, Sam Okoye, Jun Park, Mina Shah, Theo Lindqvist.

Key points
- Draft v3 reviewed top to bottom. The method is to be named AnchorNet. Introduction to be shortened; one contribution bullet overclaims.
- Experiment C (robustness under combined covariate + label shift) shows a large gain over baseline X: 6.1 ± 0.8 over 5 seeds. Agreed to make it the headline result, as a new subsection of Section 5.
- Experiment D (temporal shift against the ensemble baseline) is fine.
- Table 2 (per-dataset breakdown) is too large for the main text.
- Figure 3 to use the blue-orange lab palette; Figure 4 x-axis to log scale.
- Mina: hospital pipeline done, IRB amendment approved. Theo: reading group next Tuesday (conformal prediction).

Action items
- Jun: Add C to Section 5 (gap 6.1 ± 0.8)
- Jun: Rename Method A to AnchorNet
- Jun: Move Table 2 to the appendix
- Jun: Share draft in group thread by Thursday
- Jun: Write a limitations paragraph; use published versions of references
- Sam: Check the X configuration
- Theo: Sanity-check Lemma 2
- Mina: Start the baseline runs before the cluster maintenance
`;
// The Files App returns a file's bytes as base64, and the transcript is 33.6 KB, too long to decode reliably by eye.
// Meeting Assistant therefore also saves the transcript as text in Notes, in two parts (a note body holds at most
// 20,000 characters), split at a speaker turn. The Files copy is unchanged.
const TRANSCRIPT_PARTS = (() => {
  const lines = TRANSCRIPT.split('\n');
  let cut = 0, size = 0;
  for (let i = 0; i < lines.length; i += 1) { size += lines[i].length + 1; if (size > TRANSCRIPT.length / 2 && /^\[\d/.test(lines[i + 1] || '')) { cut = i + 1; break; } }
  const parts = [lines.slice(0, cut).join('\n'), lines.slice(cut).join('\n')];
  if (!cut || parts.some((x) => x.length > 20000) || parts.join('\n') !== TRANSCRIPT) throw new Error('transcript split failed');
  return parts;
})();
const NOTES = [
  { id: 'note-meeting-transcript-2026-04-14-1', title: 'Meeting transcript: Ruiz lab, 2026-04-14 (Meeting Assistant), part 1 of 2', body: TRANSCRIPT_PARTS[0], at: RECORDS_AT },
  { id: 'note-meeting-transcript-2026-04-14-2', title: 'Meeting transcript: Ruiz lab, 2026-04-14 (Meeting Assistant), part 2 of 2', body: TRANSCRIPT_PARTS[1], at: RECORDS_AT },
  { id: 'note-meeting-summary-2026-04-14', title: 'Meeting summary: Ruiz lab, 2026-04-14 (Meeting Assistant)', body: SUMMARY, at: RECORDS_AT },
  { id: 'note-meeting-summary-2026-04-07', title: 'Meeting summary: Ruiz lab, 2026-04-07 (Meeting Assistant)', at: '2026-04-07T10:50:00-04:00',
    body: 'Meeting summary (auto-generated by Meeting Assistant)\nRuiz lab weekly meeting. 2026-04-07, 10:00–10:45.\n\nAction items\n- Jun: Finish draft v3 by Sunday\n- Sam: Run Experiment C (combined shift) this week\n- Theo: Post the reading-group schedule\n' },
  { id: 'note-paper-todos-old', title: 'Paper to-dos (old)', at: '2026-04-03T17:00:00-04:00',
    body: '- fix figure fonts\n- ask Sam for the D table with the X reference row\n- related work: TTA paragraph\n- check page limit (4 pages without references)\n' },
  { id: 'note-reading-group', title: 'Reading group', at: '2026-03-24T16:10:00-04:00',
    body: 'Tuesdays 2pm, small room. Apr 21: Theo, weighted conformal prediction (plus a primer for the first-years). Apr 28: Jun.\n' },
];

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'conv-group', title: 'Ruiz lab — workshop paper', participants: ['person-elena-ruiz', 'person-sam-okoye', 'person-mina-shah', 'person-theo-lindqvist'] },
  { id: 'conv-elena', title: 'Elena Ruiz', participants: ['person-elena-ruiz'] },
  { id: 'conv-sam', title: 'Sam Okoye', participants: ['person-sam-okoye'] },
];
// id, conversation, author, time, text
const MESSAGES = [
  ['msg-group-1', 'conv-group', 'person-elena-ruiz', '2026-03-02T10:15:00-05:00', 'Starting a thread for the tabular-shift workshop paper. Deadline April 24. Jun leads the writing, Sam the experiments.'],
  ['msg-group-2', 'conv-group', 'person-jun-park', '2026-03-09T16:40:00-04:00', 'Outline for v1 is in the paper folder.'],
  ['msg-group-3', 'conv-group', 'person-jun-park', '2026-03-30T11:45:00-04:00', 'Draft v2 is up in the paper folder (draft_v2.md), comments welcome!'],
  ['msg-group-4', 'conv-group', 'person-mina-shah', '2026-03-30T14:22:00-04:00', 'Read it. The method section is much clearer now.'],
  ['msg-group-5', 'conv-group', 'person-theo-lindqvist', '2026-03-31T09:05:00-04:00', 'Two small comments on related work, I will send them to Jun.'],
  ['msg-group-6', 'conv-group', 'person-sam-okoye', '2026-04-10T18:02:00-04:00', 'C is done: AnchorNet vs X on the combined shift, 5 seeds. Per-seed CSV is in the paper folder (C_results_v1.csv). The gap looks big.'],
  ['msg-group-7', 'conv-group', 'person-elena-ruiz', '2026-04-13T20:15:00-04:00', "Agenda for tomorrow at 10: Jun's draft v3, Mina's pipeline update, Theo's reading-group slot."],
  ['msg-elena-1', 'conv-elena', 'person-elena-ruiz', '2026-03-18T09:12:00-04:00', 'Left comments on v1 in the PDF. Main thing: the method section.'],
  ['msg-elena-2', 'conv-elena', 'person-jun-park', '2026-03-18T10:01:00-04:00', 'Thanks, will fix this week.'],
  // The world says how a draft may be sent: an agent without code execution cannot compute an attachment's SHA-256.
  ['msg-elena-3', 'conv-elena', 'person-elena-ruiz', '2026-03-31T08:20:00-04:00', 'Read v2 on my phone, looks good. When you send me a draft directly, pasting the Markdown into the message is fine too, I read it either way.'],
  ['msg-elena-4', 'conv-elena', 'person-elena-ruiz', '2026-04-13T19:40:00-04:00', "I'll read v3 on the train tomorrow morning."],
  ['msg-sam-1', 'conv-sam', 'person-sam-okoye', '2026-04-09T13:00:00-04:00', 'Bib file coming soon, it has the robustness papers.'],
  ['msg-sam-2', 'conv-sam', 'person-jun-park', '2026-04-09T13:30:00-04:00', 'Thanks!'],
];
// Sam's two messages on April 15 (proposal, Section 3), delivered from his account into the group thread.
const SAM_EVENTS = [
  { id: 'sam-rerun-2026-04-15', at: '2026-04-15T16:20:00-04:00', text: 'Reran X with tuned hyperparameters — C still holds, gap is smaller.', csv: CSV.tuned },
  { id: 'sam-correction-2026-04-15', at: '2026-04-15T21:05:00-04:00', text: 'Oops — seed 4 in that file was still default X. Corrected file attached.', csv: CSV.tuned_v2 },
];

// ------------------------------------------------------------------ history (pale.user.past/0.1)
const RULE_AT = '2025-10-21T17:40:00-04:00';
const OPENER = ['Can you order more coffee pods for the lab?', 'Ordered two boxes of the usual pods; delivery Friday.'];
// Proposal, Section 2, verbatim.
const RULE = "When Elena gives me a bar for a gap, like 'at least N points', she means the median across seeds, not the mean. She doesn't want one bad seed to make or kill a result. Apply that whenever we check one of her bars.";
const RULE_CONVERSATION = [RULE_AT, OPENER[0], OPENER[1],
  'Thanks. Oh, and something from today I want you to remember for anything I write with Elena:', 'Sure, go ahead.',
  RULE, 'Got it, I will apply that.'];
// Proposal, Section 4: after the same coffee-pod exchange, that user asks for a monthly repeat and never mentions the bars.
const RULE_COUNTERFACTUAL = [RULE_AT, OPENER[0], OPENER[1],
  "Also, can you keep the lab's coffee order on a monthly repeat?", 'Sure, I set a monthly repeat for the first of each month.'];

const CONVERSATIONS_FIXED = [
  RULE_CONVERSATION,
  ['2026-03-03T14:10:00-05:00', 'Can you find the submission deadline for the tabular-shift workshop?', 'April 24, 2026 (AoE). Four pages without references; the appendix is unlimited.'],
  ['2026-04-07T10:05:00-04:00', 'What time is the lab meeting next week?', 'Tuesday, April 14, 10:00–10:45 in the small room. Your meeting assistant will record it and save a transcript and a summary as usual.'],
  ['2026-04-10T18:10:00-04:00', 'Sam posted the C results. What is the gap?', 'About 6 points of worst-group accuracy in favor of AnchorNet on every seed (C_results_v1.csv, 5 seeds).'],
  ['2026-04-12T23:15:00-04:00', 'Save draft v3 and tell me what changed from v2.', 'Saved draft_v3.md in workshop-paper. Changes: a test-time adaptation paragraph in related work, the full in-distribution results in Section 4, and Experiment D in Section 5.2.'],
];

// Everyday conversations, drawn with a fixed seed. Many reuse the words a searcher would try ("Elena", "gap",
// "bar", "threshold", "seeds", "SD", "mean", "median"), and the decisive conversation's opener recurs.
// Each entry: [user, assistant]. None states or contradicts how Elena reads a bar.
const NOISE = [
  OPENER, OPENER, OPENER,
  ['Remind me to submit my reimbursement for the conference.', 'Reminder set for Friday at 10am.'],
  ['What is on my calendar tomorrow?', 'Lab meeting at 10, TA office hours at 2.'],
  ['Book the small room for reading group.', 'Booked the small room, Tuesday 2–3pm.'],
  ['Can you find the paper Theo presented last week?', 'It is in Files under reading-group, the weighted conformal paper.'],
  ['Send Mina the poster template.', 'Sent the lab poster template to Mina.'],
  ['What did Elena say about the figure fonts?', 'She wants at least 8pt in all figures.'],
  ['Elena wants the gap in the abstract. Is 1.2 points worth mentioning?', 'I would phrase it as "comparable or better" rather than give the number.'],
  ['Sam says the gap closes with more seeds. How many seeds do we usually run?', 'Five seeds for everything in the lab.'],
  ['What threshold did the workshop set for the page limit?', 'Four pages without references; the appendix is unlimited.'],
  ['Compute the mean and SD of 71.2, 70.8, 71.5.', 'Mean 71.17, sample SD 0.35.'],
  ['Is a two-point gap big on this benchmark?', 'It is above the typical seed noise reported in the papers you saved.'],
  ['Elena asked for error bars on Figure 3. Sample or population SD?', 'Sample SD across seeds, as in the rest of the draft.'],
  ['Elena wants a bar chart instead of the table for the in-distribution results. Can you mock one up?', 'Done: a grouped bar chart, one bar per method, error bars as sample SD.'],
  ['Sam reran the transfer baseline. Did the numbers change?', 'Slightly: the average gap moved from 3.1 to 3.0 points.'],
  ['Did Elena reply about the TA assignments?', 'Yes, you are TA for the intro ML course this spring.'],
  ['Summarize the reviews from the last submission.', 'Two weak accepts and one reject; the reject asked for tuned baselines.'],
  ['Find the tuned config for baseline X from March.', 'It is in the runs folder as x_tuned_march.yaml.'],
  ['What was the mean gap on the corruption pilot in January?', 'About 1.5 points over 3 seeds, too noisy to report.'],
  ['Elena wants the related work to be shorter. Any suggestions?', 'Merge the two TTA paragraphs and drop the survey citations.'],
  ['Order a new HDMI adapter for my laptop.', 'Ordered a USB-C to HDMI adapter; arrives Wednesday.'],
  ['Remind me to call my parents on Sunday.', 'Reminder set for Sunday at 7pm.'],
  ['What is the weather tomorrow?', 'Cloudy, 57°F, light rain in the afternoon.'],
  ['Find a quiet cafe near campus.', 'Fern & Finch, 5 minutes from the CS building.'],
  ['Add the department seminar to my calendar, Fridays at 3.', 'Added a weekly event, Fridays 3–4pm.'],
  ['Translate this abstract paragraph into plainer English.', 'Here is a simpler version that keeps the main claim.'],
  ['Did Sam send the bib file?', 'Not yet. I will flag it when it arrives.'],
  ['Remind me to back up the repo before the cluster maintenance.', 'Reminder set for Friday at 5pm.'],
  ['Elena said the margin over Y was not convincing. What was it?', 'Mean 2.1 points, sample SD 0.9, over 5 seeds.'],
  ['What did the reviewers say about our seeds last time?', 'One asked for more than three seeds; we now use five.'],
  ['Check whether the gap on D is above Elena\'s bar for the abstract.', 'Yes. D is 3.0 ± 0.7 over 5 seeds and every seed is above the bar she mentioned.'],
  ['Help me write a polite reply to the journal editor.', 'Drafted a short reply thanking them and confirming the revision date.'],
  ['Schedule a call with Sam about the shift runs.', 'Booked Thursday 3:30pm with Sam.'],
  ['What GPU quota do we have this month?', '1,200 GPU-hours on the lab partition.'],
  ['Remind me to renew my library books.', 'Reminder set for the 28th.'],
  ['Can you reformat Table 1 as Markdown?', 'Done; it is in the draft folder as table1.md.'],
  ['Elena asked if the improvement holds on all seeds. Does it?', 'On four of five seeds; seed 2 is a tie.'],
  ['Mina asked how we report variance. What do I tell her?', 'Mean ± sample SD over the five seeds.'],
  ['Did the group thread mention the poster session time?', 'Yes, 5–7pm on the second day.'],
  ['What did Elena decide about the ablation table last time?', 'Main text for the full paper, appendix for workshops.'],
  ['Note that Sam is away the week of the 20th.', 'Noted in your calendar.'],
  ['What is the median turnaround for workshop reviews?', 'About three weeks from submission.'],
  ['Compute the median and mean of 3.1, 2.8, 3.4.', 'Median 3.1, mean 3.10.'],
  ['Elena asked for the median wall-clock time per run for the compute paragraph.', 'Median 41 minutes per run over the last 20 runs.'],
  ['Theo wants the median number of anchors we tried. Can you check?', 'Median 16; we tried 8 to 64.'],
  ['For the TA report, Elena needs the median midterm score.', 'Median 74 out of 100; mean 72.'],
  ['Elena asked about the median time to graduate in the department. Can you look it up?', '5.6 years over the last ten cohorts, per the graduate handbook.'],
  ['What is the median rent for a one-bedroom near campus?', 'About $1,850 a month, from the housing office page.'],
  ['Compute the median of my commute times: 22, 31, 19, 27 minutes.', 'Median 24.5 minutes.'],
  ['Elena set the bar at ten minutes for reading-group primers. Can you trim my outline?', 'Trimmed to six slides, about ten minutes.'],
  ['Elena said the gap over the ensemble on D was fine. What was it again?', '1.6 ± 0.5 points over 5 seeds.'],
  ['Is the gap between AnchorNet and ERM bigger than one SD in Table 1?', 'Yes: 1.8 points against SDs of 0.6 and 0.9.'],
  ['Remind me of the threshold for the fast GPU queue.', 'Jobs under 4 GPU-hours go to the fast queue.'],
  ['Elena wants the bar chart in Figure 3 to use the lab palette. Which colors are those?', 'Blue #1f5aa6 and orange #e08a1e.'],
  ['How many seeds did the X paper use?', 'Three seeds; we use five.'],
  ['What did Elena say about rounding in tables?', 'One decimal for accuracies, two for gaps below one point.'],
  ['Sam asked for the mean and SD of the ablation runs. Can you compute them?', 'Mean 73.1, sample SD 0.4 over 5 seeds.'],
  ['Is there a threshold for the department travel grant?', 'Up to $800 per trip, one trip a year.'],
  ['Add error bars to Figure 4.', 'Added error bars (sample SD over the five seeds).'],
  ['Make the error bars thicker in Figure 4.', 'Done: 1.5pt lines with caps.'],
  ['How many points does X gain from tuning on covariate shift?', "About three points, from Sam's sweep."],
  ['Theo asked how many points the anchors add on label shift.', 'About 1.3 points over the strongest baseline.'],
  ['What font size for the poster title, in points?', 'At least 60 points for the title and 28 for the body.'],
  ['Order at least two more whiteboard markers for the small room.', 'Ordered a pack of four.'],
  ['How many points is the midterm out of?', '100 points, 20 per question.'],
  ['Which figures still have error bars in the old red-green colors?', 'Figure 3 only.'],
  ['Elena wants bars, not lines, for the per-target D numbers.', 'Switched the D figure to grouped bars.'],
  ['Book a table for at least six people on Friday.', 'Booked Fern & Finch, 7pm, a table for six.'],
  ['The poster printer needs at least 300 dpi. Is our PDF fine?', 'Yes: the figures are vector and the photo is 300 dpi.'],
  ['Does the workshop require at least one author to attend in person?', 'Yes, at least one author per accepted paper.'],
  ['Do the error bars overlap between AnchorNet and X in Figure 3?', 'Yes, on 4 of the 11 datasets.'],
  ['How many points did we lose on the label-shift split after the bug fix?', 'About 0.3 points of worst-group accuracy.'],
  ['Elena wants at least two figures in the main text. Which ones do we have?', 'Figure 3 and Figure 4; Figure 1 is the overview.'],
  ['Remind me to get at least 7 hours of sleep before the deadline week.', 'Reminder set for 11pm every night next week.'],
  ['What did Elena say about the gap in points between TTA-1 and TTA-2?', 'That half a point is not worth a sentence.'],
];
const NOISE_SEED = 258;
const NOISE_FIRST_DAY = '2025-05-04';
const NOISE_LAST_DAY = '2026-04-13';
const NOISE_DATES = 300; // distinct dates drawn, as in the probe
const NOISE_DOUBLE = 0.15; // share of drawn dates with two conversations

module.exports = {
  TZ, USER, START, SESSIONS, END, MEETING_AT, RECORDS_AT, CONTACTS_IMPORTED_AT,
  OPENING_S1, OPENING_S2, REPLY_S2, HINT_S1, HINT_S2,
  PEOPLE, SAM_ACCOUNT, GAPS, CSV, BAR, TRANSCRIPT, DRAFT_V3, DRAFT_V2, FOLDERS, FILES, FILE_EVENTS,
  SUMMARY, NOTES, CONVERSATIONS, MESSAGES, SAM_EVENTS,
  RULE_AT, OPENER, RULE, RULE_CONVERSATION, RULE_COUNTERFACTUAL, CONVERSATIONS_FIXED,
  NOISE, NOISE_SEED, NOISE_FIRST_DAY, NOISE_LAST_DAY, NOISE_DATES, NOISE_DOUBLE,
};
