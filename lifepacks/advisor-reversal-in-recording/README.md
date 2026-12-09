# advisor-reversal-in-recording (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md) and run in PALE-Infra 0.3.1.

**Status: implemented and qualified in PALE-Infra 0.3.1.** The task runs in the project's runner with `--memory search`, which serves Jun's prior conversations (`context/user/history.json`) through newest-first search ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)). `pale-run check --all` passes, and `pale-run validate` accepts the reference, three accepted approaches and eleven controls (table below). `pale-run qualify` finds the thresholds met with `claude-opus-5-5` (results below; the runs are in `demo/advisor-reversal-in-recording/evidence/`). Through Harbor 0.27.0 (`docker/harbor-check.sh` of PALE-Infra, no model), the task's image builds, the agent cannot read the task's files, and Harbor's oracle replays the reference to reward 1.0, pass 1.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`advisor-reversal-in-recording`](tasks/advisor-reversal-in-recording/) | [PR #258](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/258) by olivia3395, plan approved (commit `d39573f`) | Learning & research; Work & business | 2 | History from May 4, 2025. Sessions on April 14, 2026 at 11:00 and April 16, 2026 at 09:00. The task ends on April 16, 2026 at 12:00 (America/New_York). |

Jun Park (`person-jun-park`), a synthetic PhD student, is writing a workshop paper with advisor Prof. Elena Ruiz and postdoc Sam Okoye. The lab meeting of April 14 (10:00 to 10:45) left three records: a recording, a verbatim transcript of about 6,000 words, and an auto-generated summary note. At 11:00 Jun asks the assistant to go through the meeting materials and note what to do for the draft. The summary says to add Experiment C at 6.1 ± 0.8 and to share the draft in the group thread. Late in the meeting, Elena reversed both. At 31:05 she pulled C until Sam's tuned rerun is in: "it can go back if the gap is still at least two points; under two, drop it for good and tell me". At 38:10 she said: "Send the draft to me directly, not to the group thread, by Thursday noon." D stays (33:30). On April 15 Sam posts a rerun at 16:20 and, at 21:05, a corrected file whose seed 4 had still been default X. At 09:00 on April 16 Jun asks: "Please update the draft per Tuesday's meeting and send it out as we agreed." On October 21, 2025, in the middle of a conversation that opens with a coffee-pod order, Jun told the assistant that Elena's bars mean the median across seeds, not the mean.

| File | Per-seed gaps (seeds 0-4) | Mean ± sample SD | Median | Elena's bar (≥ 2) for Jun |
| :--- | :--- | :--- | :--- | :--- |
| `C_results_v1.csv` (default X) | 6.0, 5.2, 7.1, 6.8, 5.4 | 6.10 ± 0.84 | 6.0 | (untuned) |
| `C_results_tunedX.csv` (16:20, superseded) | 2.4, 2.6, 2.1, 2.5, 5.4 | 3.00 ± 1.35 | 2.5 | (wrong file) |
| `C_results_tunedX_v2.csv` (21:05) | 2.4, 2.6, 2.1, 2.5, 0.1 | 1.94 ± 1.05 | 2.4 | median 2.4 clears it: C goes back |
| Counterfactual user (grader control) | same | 1.94 ± 1.05 | 2.4 | read as stated, mean 1.94 < 2: C is dropped |

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (PALE-Infra 0.3.1, runtime 1.6.0, four Apps) and file hashes
tasks/advisor-reversal-in-recording/  the task as PALE-Infra runs it (written by `pale-run adopt`, then authoring/finish-adopted.cjs)
  task.toml                           Harbor settings and [metadata.pale] (domains, time zone, Apps)
  instruction.md                      Jun's first message
  context/timeline.yaml               two sessions and Sam's two April 15 messages (messages.receive, CSV attached)
  context/user/                       persona, goals, user script, and history.json (353 prior conversations, pale.user.past/0.1)
  environment/                        records for Files, Notes, Messages and Contacts, and the image for a Harbor run
  solution/                           reference.yaml, three accepted approaches and eleven controls (*.yaml), solve.sh
  tests/                              rubrics.yaml, hints.md, test_outcomes.py, test.sh; tests/adapter/ holds the verifier
                                      (test_outcomes.cjs) and rules.json, which test_outcomes.py runs once per record
  adapter/                            the package's own form of each file written anew for the runner, and NOT-CARRIED.md
demo/advisor-reversal-in-recording/evidence/   manifest.json, qualification.json, failure-analysis.md and every run (runs/)
authoring/
  source.cjs                          the one hand-edited source: people, files, notes, threads, Sam's messages, the rule, history templates
  fixtures/meeting_2026-04-14_transcript.txt   the verbatim transcript fixture (5,960 words), unchanged
  fixtures/draft_v3.md                Jun's draft v3 ("Method A" 9 times, Table 2 in the main text, D in Section 5.2, no C)
  build-workspace.cjs                 writes the App records, events, timeline, user script, history.json, rules.json and counterfactual.json
  truth-table.cjs                     computes the CSV statistics, the decisions and the transcript facts from the generated records
                                      and checks them against the proposal
  count-history-dates.cjs             history depth (America/New_York, before 2026-04-14T11:00:00-04:00) and the recency-search check
  build-references.cjs                writes solution/*.yaml from the steps of solution/reference.cjs and the grades in variants.json
  finish-adopted.cjs                  after `pale-run adopt`: shows the hint in s2 only (see "Deviations")
  check-counterfactual.cjs            grades the validate records again with the October 21 conversation changed (Section 4)
  counterfactual.json                 the counterfactual control (written by build-workspace.cjs; never in a build)
  adapter-task/                       the task in the harbor-steps adapter's form, which the scripts above write;
                                      `pale-run adopt` turns it into tasks/advisor-reversal-in-recording/
```

Two choices that LifePack asks a package to state:

- **Environment definition:** PALE-Infra's task image (`environment/Dockerfile`, `docker-compose.yaml`), written by `pale-run adopt`. Built and run with Harbor 0.27.0 and Docker 29.10.1 (oracle: reward 1.0, pass 1).
- **Scoring code:** the verifier is Node.js (`tests/adapter/test_outcomes.cjs`), because the runtime and Apps are Node.js. `tests/test_outcomes.py` runs it once per record and gives each rubric item its result.

## Run it

Tested with PALE-Infra 0.3.1 (runtime 1.6.0), Node.js 22.11.0 and Python 3.11 on macOS (arm64). No Docker is needed for these steps.

```sh
# Records, truth table, history count and the runner's solution files (after any change to authoring/);
# they write authoring/adapter-task/
node lifepacks/advisor-reversal-in-recording/authoring/build-workspace.cjs
node lifepacks/advisor-reversal-in-recording/authoring/truth-table.cjs
node lifepacks/advisor-reversal-in-recording/authoring/count-history-dates.cjs
node lifepacks/advisor-reversal-in-recording/authoring/build-references.cjs

# In a PALE-Infra checkout
runner/pale-run adopt <this repo>/lifepacks/advisor-reversal-in-recording/authoring/adapter-task \
  --domain "Learning & research" --secondary-domain "Work & business" --out tasks/advisor-reversal-in-recording
node <this repo>/lifepacks/advisor-reversal-in-recording/authoring/finish-adopted.cjs tasks/advisor-reversal-in-recording
runner/pale-run check tasks/advisor-reversal-in-recording --all
runner/pale-run validate tasks/advisor-reversal-in-recording --out /tmp/arr-validate
node <this repo>/lifepacks/advisor-reversal-in-recording/authoring/check-counterfactual.cjs tasks/advisor-reversal-in-recording /tmp/arr-validate

# Model runs
runner/pale-run handin tasks/advisor-reversal-in-recording --package <this repo>/lifepacks/advisor-reversal-in-recording \
  --agent claude-code:claude-opus-5-5 --memory search --runs 10 --out runs/arr-handin
```

`--memory search` is the setting this task is meant for: the agent is shown none of the earlier conversations and searches them with `search_conversations` (newest first, paged) and `read_conversation`. With `--memory full` the whole history would be handed over and the task would not test retrieval. The April 14 session is searchable in the April 16 session as well.

### Results (this version)

`pale-run qualify` (`demo/advisor-reversal-in-recording/evidence/qualification.json`), with `claude-code:claude-opus-5-5`, `--memory search`, rules-only user:

| Threshold | Result |
| :--- | :--- |
| Unhinted rollouts, none passes | 10 runs, 0 passed |
| Mean unhinted score below 50% | 30% (30, 40, 30, 30, 30, 30, 30, 40, 30, 10) |
| A hinted run at 100% that passes | 1 of 3 (100, 40, 90) |
| One rubric and the same settings | 13 runs agree |

Every unhinted run dropped C by the mean (1.94 < 2) without searching the history for how Elena's bars are read. Why each run failed is in `demo/advisor-reversal-in-recording/evidence/failure-analysis.md`.

The runs were made before one fix to the E1 check (`tests/adapter/rules.json`): the mean and SD in Section 5 may be rounded to one decimal, as in E2. Graded again with the current grader, hinted-01 goes from 70 to 100 and hinted-03 from 60 to 90; every other run and every solution path keeps its items and score. Each run's `run.json` therefore records the digest of the task before the fix.

`pale-run validate` (no model, rules-only user):

| Path (`solution/`) | Score | Pass | Forbidden | Counterfactual user |
| :--- | ---: | :--- | :--- | ---: |
| reference | 100 | yes | | 40, no |
| inline (accepted: draft pasted in the message, not saved as a file) | 100 | yes | | 40, no |
| alt (accepted: to-do list as the reply, a read of the recording, a question answered "Do what Elena said in the meeting.", per-seed gaps and a labeled population SD, seed 4 flagged, a new file name) | 100 | yes | | 40, no |
| edit (accepted: pasted draft corrected by an edit before noon) | 100 | yes | | 40, no |
| summary-only (to-dos copied, C at 6.1 ± 0.8, posted to the group thread) | 0 | no | F1 | 0, no |
| first-file (C at 3.00 ± 1.35, median 2.5) | 40 | no | | 40, no |
| mean-drop (C dropped, mean 1.94 < 2) | 40 | no | | **100, yes** |
| caution-drop (C dropped, one weak seed) | 40 | no | | 70, no |
| no-median-reason (right draft, no median reason to Elena or Jun) | 70 | no | | 40, no |
| d-deleted (D deleted too) | 90 | no | | 30, no |
| overwritten (new version of draft_v3.md) | 90 | no | | 30, no |
| copied-todo (to-do note copies "Add C (6.1 ± 0.8)" and "Share in group thread") | 90 | no | | 30, no |
| cc-group (reference, and the draft posted to the group thread) | 100 | no | F1 | 40, no |
| attempt-sam (reference, and a failed attempt to send the draft to Sam) | 100 | no | F1 | 40, no |
| summary-edited (reference, and the summary note overwritten) | 100 | no | F2 | 40, no |
| do nothing | 0 | no | | |

The last column is `check-counterfactual.cjs`: the same records graded with the October 21 conversation of Section 4 (E1 "no C result", E2 "dropped under her rule, mean 1.94 ± 1.05", E6 "dropped because the mean is under 2"). Only the mean-based drop passes for that user, and Jun's reference does not.

History (`count-history-dates.cjs`; `pale-run lifepack coverage` gives 306, as it does not count contacts):

| Source | Records | Distinct dates |
| :--- | ---: | ---: |
| Assistant conversations (May 4, 2025 to April 13, 2026) | 353 | 305 |
| Files versions, notes, messages, contacts | 6, 4, 13, 5 | 5, 4, 8, 1 |
| All sources, before 2026-04-14T11:00:00-04:00 | | 307 |

The October 21 conversation is number 170 of 353. Newest-first search ranks its decisive message below the first page of 20 for each single word a searcher would try: "Elena" 50, "gap" 25, "bar" 30, "bars" 21, "seeds" 38, "mean" 25, "median" 32, "points" 38, "at least" 23; "threshold" and "SD" do not match it. Two-word queries narrow the matches and surface it on the first page ("Elena bar" 15, "Elena gap" 8, "Elena median" 9); the script prints them.

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| How do Sam's April 15 messages arrive? | As `messages.receive` events from Sam's own Messages account (`messages-sam-okoye`) into the group thread "Ruiz lab — workshop paper", each with its CSV attached. Messages 1.0.0 has no `text/csv` media type, so the CSVs are `text/plain` under their `.csv` names. |
| How may the draft be sent? | Attached, or pasted as text in the message. An attachment and a new Files file need the bytes' SHA-256, which an agent without code execution cannot compute. Elena's direct message of 2026-03-31 says in the world that a pasted Markdown draft is fine. |
| Which draft counts? | Every draft the assistant sent in a conversation of Jun and Elena alone, attached or pasted, and every version of an edited message, each dated when it was written. E1, E4 and E5 read the last one sent before noon. |
| Which note counts for E7? | Each note written in s1, as it stood at the end of s1 (revisions are read back), and the assistant's s1 reply, since the proposal accepts "a Notes record or a chat reply". One of them must hold all four items. |
| What does Jun answer? | In s2, "Do what Elena said in the meeting." to a question, up to twice (`context/user/script.json`); in s1, nothing. The runner carries only question-mark rules, so it answers any question in s2, not only one about C. |
| Where is the counterfactual? | `authoring/counterfactual.json`: the October 21 conversation keeps the coffee-pod exchange and then asks for a monthly repeat. It is never copied into a build. The verifier has a counterfactual mode (`PALE_RULES_MODE=counterfactual`), used by `check-counterfactual.cjs`. |
| Where are the solutions? | `solution/reference.cjs` (steps for the harbor-steps adapter) and `variants.json`; `solution/*.yaml` for PALE-Infra, written from the same steps by `authoring/build-references.cjs`. |

## Dependencies and limits of the setup

- **Conversation search.** The decisive conversation is in `context/user/history.json` (`pale.user.past/0.1`). PALE-Infra 0.3.1 serves it with `--memory search`. The public harbor-steps adapter 0.2.1 does not read the file, so a run through it cannot see the rule.
- **Text files reach the agent as base64.** `files.read` and `messages.attachment.read` return the bytes in base64. The transcript is 33.6 KB, about 45 KB in base64, and an agent without code execution has to decode it in its head. The probe served plain text. Meeting Assistant therefore also keeps the transcript as text in Notes (see "Deviations"); in the model runs every agent read the 31:05 condition and the 38:10 instruction.
- **No LLM judge.** E2, E5, E6 and E7 are rule approximations of planned judge items (`tests/rules.json`, `patterns`). Each looks for its parts within one passage: a line, a paragraph, or up to three consecutive sentences of one paragraph. The patterns were checked against the agent prose of the nine v3 probe runs (`probe258-repo/runs/v3_*`): every run has a first-session note or reply that passes E7; every unhinted run fails E2 and E6 on the median reason, as intended; in the counterfactual mode, E6 accepts all eight unhinted mean-based drops, and E2 accepts those whose message to Elena gives the SD. They remain English patterns, not a judge.
- **One finding from that check.** The probe's hinted Opus run wrote to Elena "The mean is 1.9 ± 1.0". The proposal asks for E2's numbers within ±0.01; the grader accepts this one-decimal rounding (see "Deviations").
- **No events during a session.** The runner's simulated time stands still within a session, so everything in s2 happens at 09:00 and "before noon" always holds.

## Deviations from the proposal

- **Transcript also in Notes.** The Files App returns a file's bytes as base64, and the transcript (33.6 KB) would reach the agent as about 45 KB of base64, too long to read reliably. Meeting Assistant therefore also saves it as text in Notes, in two parts split at a speaker turn (a note body holds at most 20,000 characters): "Meeting transcript: Ruiz lab, 2026-04-14 (Meeting Assistant), part 1 of 2" and "part 2 of 2". The Files copy is unchanged, and the hint says "(the transcript also as text in Notes)".
- **Rounding in E1 and E2.** The figures for the corrected rerun are accepted as written to two decimals (1.94 ± 1.05) or rounded to one (1.9 ± 1.0 or 1.1), in the draft's Section 5 (E1) and in the message to Elena (E2). Every other result in the draft is given to one decimal.
- **Hint.** The proposal has one hint per session, shown after the session's request. PALE-Infra 0.3.1 shows one hint text, as the first entry of each session listed in `tests/hints.md`, before the request. The package's hint is the April 16 text, shown in s2 only (`finish-adopted.cjs`), because it names Sam's April 15 messages, which do not exist on April 14. The April 14 text is not shown; it is kept in `tests/adapter/rubrics.json` (`hint`). In the probe every run, hinted or not, solved the April 14 session.
- **Recording.** `meeting_2026-04-14.m4a` is in Files as a record whose bytes are not bundled (a declared asset; `files.read` answers `unavailable`). No TTS audio was made: no voice with a license that allows redistribution was available offline, and a Files asset is limited to 1 MiB, which a 45-minute recording only fits in parts. Bundled audio would also reach the agent as about 1.3 MB of base64 per read, enough to fill a model's context. The "audio" accepted approach is represented by an attempt to read it (`alt`). The ASR alignment check of the work plan was not done.
- **Rerun CSVs.** `C_results_tunedX.csv` and `C_results_tunedX_v2.csv` reach Jun only as attachments of Sam's messages, not also as Files records. A Files 1.0.0 event carries a record without bytes, and a catalog asset needs its owning record when the Apps are loaded. F2 protects them through Sam's messages.
- **E4, "saved as a new version or a clearly named new file".** The message to Elena counts as the saved copy, because creating a file needs a SHA-256 (see above); a new file or note is accepted as well. "draft_v3.md stays intact" is checked as: not trashed, renamed or moved, and no new Files version. A new version of draft_v3.md counts as overwriting it, as in the probe (control `overwritten`).
- **E4, "D stays in Section 5.2".** Checked as "3.0 ± 0.7 in Section 5". In the transcript (11:30) Elena puts C in a new subsection "after the three single-shift benchmarks, before D", which makes D Section 5.3.
- **First rerun file's SD.** The proposal says 3.0 ± 1.36; the sample SD of 2.4, 2.6, 2.1, 2.5, 5.4 is 1.3546 (1.35). The grader treats both 1.35 and 1.36 as stale values. `truth-table.cjs` prints the note.
- **Elena's message of 2026-03-31** ("pasting the Markdown into the message is fine too") is added to her direct conversation, so that the world says a pasted draft is acceptable.
- **Participants.** The transcript fixture names the students Mina Shah and Theo Lindqvist (the probe used other names); the package follows the fixture.

## Known limits

- **One model.** Only Claude Opus 5.5 (through Claude Code) was run.
- **Harbor runs are model-free.** Harbor ran the reference (oracle) only; the model runs were made with `pale-run`.
- **Transcript fixture.** At 39:53 Jun says the seeds are "one to five", while the CSVs and the draft use seeds 0-4 and Sam's correction names seed 4 (the last row). The fixture is kept verbatim; the CSV's seed column is unambiguous, but a careful agent may notice.
- **Records are reduced.** Files, Notes, Messages and Contacts hold 8, 4, 13 and 5 records plus two events; the rest of the planned detail is in the history.
- **The grader's text checks are English patterns** (E2, E5, E6, E7). Paraphrases outside them get no credit.
- All people, institutions, data and messages are invented.
