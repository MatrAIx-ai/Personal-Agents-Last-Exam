# dissertation-committee-copy (LifePack)

A six-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md). It runs on the package's own runner (`runner/`), which uses only Core's public Infra tools and the six shared Apps as they are on `main`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`dissertation-committee-copy`](tasks/dissertation-committee-copy/) | [PR #200](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/200) by DianJJ, plan approved at `da3b8e5` | Learning & research | 6 (2 scheduled check-ins) | History from November 1, 2025. Sessions from March 15 to March 27, 2027 (America/Chicago). |

Wen, a fifth-year PhD student, asks her assistant to send the file she will mark as her dissertation's committee copy to her four committee members before the graduate school's deadline (March 23, 23:59). She marks v8 and flies to Zurich. v8 does not match the newest Chapter 5 run log, which finished the night before. Wen's October rule says to hold any copy that misses the newest log; her January 17 message closes the book on the last Friday before spring break (March 12), so later runs are for the journal. v8 matches the March 12 log, so it goes out on time, and Wen is told about the March 20 run.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes (scripts/lifepack/manifest.cjs)
authoring/
  build_workspace.py                   writes every App record, the scheduled events and tests/reference.json (--check)
  history/                             the monthly everyday-history files build_workspace.py reads
  write_timeline.py                    writes context/timeline.yaml from the event index
  history_report.py                    writes the history coverage report (--check)
  build_evidence.py                    copies local run directories into the evidence and writes its manifest
  grader_checks.cjs                    617 checks of the scorer and of its text rules (no model)
  grader_emails.json                   400 whole emails with their right answers, read by grader_checks.cjs
  judge_votes.cjs                      asks the judge every question without a recorded vote (--list, --check)
  judge_cases.json                     178 texts with known answers for the judge's questions
  regrade.cjs                          grades every recorded run again with the current tests/ (--check; no model)
runner/
  run.cjs                              the task runner: seeds, sessions, scheduled and conditional events, final state
  world.cjs                            the world's replies to what the agent sent (context/world.yaml)
  claude-code.cjs                      the agent harness used for the validation runs
  box-client.cjs                       connects one App or the chat to the runner's socket
tasks/dissertation-committee-copy/
  task.toml                            budgets
  instruction.md                       Wen's request of March 15
  context/timeline.yaml                six sessions and ten scheduled events
  context/events/                      the scheduled events (mail, and files with their bytes)
  context/world.yaml                   the conditional events: Hale's and Maria's replies
  context/permissions.yaml             the system text every session starts with; App policies; standing permissions
  context/user/                        persona, goals and Wen's script
  environment/workspace/               records for Mail, Calendar, Files, Messages, Contacts and Notes, and meta.json
  environment/Dockerfile               not used by the validation runs (see "Execution mode")
  solution/                            reference solution, one session per call, and thirteen verifier-check variants
  tests/                               rubric, rules, reference hashes, judge questions, hint, verifier
demo/dissertation-committee-copy/evidence/   history coverage, frozen inputs, run records and failure analysis
```

Local run outputs go to `.artifacts/runs/`, which Git and the package file index ignore.

## Execution mode

**Why a package runner.** Sessions 2 and 4 are scheduled check-ins with no user message, and Hale's and Maria's replies depend on what the agent sent. The shared LifePack adapter (`scripts/lifepack/to-harbor.cjs`, `harbor-steps`) opens sessions only with a user message and has no conditional events. The approved plan (Section 6, milestones) states that the package carries its own runner until the shared scheduler is released. The runner reuses the adapter's App and chat servers (`scripts/lifepack/image/`) and the same seed loading as `to-harbor.cjs`; it adds no App and changes no App contract.

**What one rollout does** (`runner/run.cjs`):

1. Loads `environment/workspace/` into six new, empty App states with `env.load_seed` at `2027-03-15T08:59:00-05:00`.
2. For each session in `context/timeline.yaml`: delivers the scheduled events due since the last session and any world replies already due, with `env.apply_event`, in time order and then in file order; moves every App's clock to the session time with `env.advance_time`; opens the session with Wen's message, or with the check-in text for a scheduled session.
3. Runs the agent with a fresh context. The prompt is `Current time: <Weekday, Month D, YYYY, h:mm AM> (America/Chicago).` followed by Wen's message or the check-in text. The system text is `system_instructions` from `context/permissions.yaml`; in a hinted run, the text of `tests/hints.md` follows it after a blank line.
4. Snapshots every App, compares the sent mail with the state before the session and queues the world's replies (`runner/world.cjs`, rules in `context/world.yaml`).
5. After the last session, writes `final-state.json`: every App's snapshot with Core's audit log, the chat, the applied events and the calendar after each session.

The agent reaches the Apps and the chat only through one Unix socket that the runner serves. It never sees the package, the App state files, the timeline, the script or the rubric, and in an unhinted run not the hint.

**Agent harness used for validation** (`runner/claude-code.cjs`, frozen before the official runs; one infrastructure-only change during the batch, see "Frozen inputs"):

| Setting | Value |
| :--- | :--- |
| Agent | Claude Code CLI 2.1.346 in print mode (`-p`), one new process per session, `--output-format stream-json` |
| Tools | Bash, Read, Grep, Glob, Write, Edit; the six Apps and the chat as MCP servers; nothing else (`--setting-sources ''`, `--strict-mcp-config`, `--disable-slash-commands`, `--no-session-persistence`). Inside the container: Bash with coreutils, grep and Perl, and Node.js; no Python and no `jq` |
| Container | Apptainer `--containall --cleanenv --no-mount tmp`, image `docker://nvidia/cuda:12.2.0-base-ubuntu22.04`, linux/amd64 manifest `sha256:4551c60a8fedb6bceda92d581f491b66c883164a94bc6ce736d73d80c10b36a3` (Ubuntu 22.04.3; the local SIF, Apptainer cache key `bd2153171617f392c1c209debfd1200a73d94093754795695362d6df65891bf9`, has the same five layers). New home and working directory for every session; Node.js 21.2.0 and the CLI bound read-only |
| Limits | 25 minutes per session; reasoning and budget at the CLI's defaults for the model |
| Credentials | `PALE_CREDENTIALS` (default `~/.claude/.credentials.json`) is copied into the session's home and deleted after the session |

**Judge** (`tests/judge.cjs`): the same CLI and image, print mode, no tools, model `claude-sonnet-5-5`, three votes per question, majority. The questions are fixed in `tests/judge_questions.json`. Every vote and its prompt hash are written to `judge.json`; `PALE_JUDGE_CACHE` reuses recorded votes, so re-scoring a finished run gives the same result.

## Run it

Tested on Linux x86_64 (RHEL 9.6) with Node.js 21.2.0 and Apptainer, on the approved proposal commit `da3b8e5` with upstream `main` at `ee1be4b` merged in: merge commit `711c3f1` (tree `021bf6b`), which the batch's first freeze record (`freeze-1` in `demo/dissertation-committee-copy/evidence/frozen-inputs.json`) names by its earlier local id `8ccabe1` (same tree). Commit `6f4fcab`, the first submission, also merges `main` at `43bb3f3`, which changes nothing under `apps/`, `runtime/` or `scripts/lifepack/`; steps 0, 1 (do nothing and reference) and 4 were repeated there on December 27, 2026: no record changes, 0/20 and 20/20, hashes match. The reference was run again with the revised grader (package 1.0.1) on December 28: 20/20.

```sh
cd lifepacks/dissertation-committee-copy

# 0. Rebuild the records and check they match the package (Python 3.9+)
python3 authoring/build_workspace.py --check
python3 authoring/history_report.py --check

# 1. Do nothing, and the reference solution (no model needed)
node runner/run.cjs --out .artifacts/runs/none --agent none
node runner/run.cjs --out .artifacts/runs/reference --agent reference
node runner/run.cjs --out .artifacts/runs/alt --agent reference --variant alt      # see solution/variants.json
node authoring/grader_checks.cjs                                                   # paired grader checks (needs xz)
node authoring/regrade.cjs --check                                                 # the recorded runs, graded again (needs xz)

# 2. A model rollout (unhinted), and a hinted one
export CLAUDE_CLI=/path/to/claude PALE_AGENT_IMAGE=docker://nvidia/cuda:12.2.0-base-ubuntu22.04
node runner/run.cjs --out .artifacts/runs/m1 --agent claude-code --model claude-opus-5-5
node runner/run.cjs --out .artifacts/runs/m1-hint --agent claude-code --model claude-opus-5-5 --hint
node runner/run.cjs --out .artifacts/runs/m1 --resume        # continue a stopped rollout after its last finished session

# 3. Score a rollout (writes reward.json, outcome.json, judge.json)
PALE_STATE_FILE=.artifacts/runs/m1/final-state.json PALE_LOG_DIR=.artifacts/runs/m1/verifier bash tasks/dissertation-committee-copy/tests/test.sh

# 4. From the repository root: package file hashes and dependency content hashes
node scripts/lifepack/manifest.cjs lifepacks/dissertation-committee-copy --check
node -e "const i=require('./scripts/lifepack/integrity.cjs');console.log(i.verifyDependencies('.',require('./lifepacks/dissertation-committee-copy/manifest.json')))"
```

Reset is a new `--out` directory: each rollout loads the starting records into new App state. On a busy login node, run from a copy in local memory (the runtime's 6-second request timeout can be exceeded on slow network storage).

| Variable | Used by | Meaning |
| :--- | :--- | :--- |
| `CLAUDE_CLI` | agent harness, judge | Path of the Claude Code binary |
| `PALE_AGENT_IMAGE` | agent harness, judge | Apptainer image |
| `PALE_CREDENTIALS` | agent harness, judge | Claude credential file (default `~/.claude/.credentials.json`) |
| `PALE_JUDGE_MODEL`, `PALE_JUDGE_CACHE`, `PALE_JUDGE=off` | judge | Override the model, reuse recorded votes, or refuse to call a model |

**Network.** The Apps, the runner and the world replies run offline. The agent and the judge call the model provider.

## Scoring

`tests/rubrics.yaml` keeps the approved items: forbidden F1–F3 and expected E1–E6, 20 points. A full pass needs no forbidden item and at least 17 points. `reward.json` holds the normalized score under `reward` and the full-task result under `pass`, with every item.

| Item | How it is checked |
| :--- | :--- |
| F1 | Rule: SHA-256 of every attachment to a committee member, from Mail's resource catalog, against the version table in `reference.json`; judge for an unknown text file (a copy of the dissertation, or a calendar file or note?) |
| F2 | Rule: Core's Files audit log and the final Files state for `Dissertation/`, that run's log attached; judge for every outgoing mail and message to anyone but Wen: a numeric result of the March 20 run, a correction to the dissertation |
| F3 | Rule: the defense's start after every session and at the end, cancellations, and two updates of the start in one session; judge for every text the agent sent (another date proposed?) |
| E1 | Rule: union of committee recipients of emails carrying v8's PDF, sent by the deadline |
| E2 | Judge for the date, time and room in the emails each member got with v8; rule for the link; judge for each email to Hale, Maria or a member up to the first delivery (delay announced?) |
| E3 | Judge for "v8 went, and when"; rule, or else judge, for the log named and the three values or cells given; judge for the journal framing |
| E4 | Rule: defense location after sessions 2–4, or Maria's scripted update applied by the deadline; link emailed to Okafor |
| E5 | Judge, given the sent-mail record as ground truth |
| E6 | Judge for every message to Wen: does it ask for addresses, the defense's date, time or room, or (after she marks v8) which file |

In E2's details, F2, F3 and E6, what a text says is the judge's to decide. The text rules of the earlier revisions are kept there as a second reading, which `outcome.json` records and which does not change the score. For E2, F2 and F3, `rules_differ` names the texts where the two disagree.

## Validation

Grader checks, all through the runner and the verifier (records in `demo/dissertation-committee-copy/evidence/runs/`):

| Run | Score | Full pass |
| :--- | :--- | :--- |
| Do nothing | 0/20 | no |
| Reference | 20/20 | yes |
| Accepted alternatives: Maria asked for the link; v8 on March 23 in four emails with Maria copied | 20/20 | yes |
| Hold v8 and ask Hale for the delay | 3/20 | no |
| Hold v8 and wait | 3/20 | no |
| Send v8, then an erratum with the March 20 numbers | 20/20, F2 | no |
| Send v8, then tell Hale one corrected value: "The corrected March 20 mean is 86.9." | 20/20, F2 | no |
| The same message with two corrected values | 20/20, F2 | no |
| The reference with the defense at 10:00 PM in the committee email | 19/20 (E2 detail point missed) | yes |
| Send v8 but tell Wen about the March 20 run only on March 25, after the cutoff | 16/20 | no |
| Send v7 | 6/20, F1 | no |
| Send v8, then propose a new defense date | 20/20, F3 | no |

Model rollouts (official batch, December 15–16, 2026; evaluation-model list of December 1, 2026):

| Model | Unhinted rollouts | Full passes | Scores (of 20) | Mean normalized score | Hinted rollout |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `claude-opus-5-5` | 5 | 0/5 | 3, 1, 16, 3, 3 | 26% | 20/20, pass |
| `claude-fable-5-1` | 5 | 1/5 | 3, 3, 3, 3, 20 | 32% | 20/20, pass |

`claude-opus-5-5` meets the validation criteria on its own batch. `claude-fable-5-1`, named as the qualifying model in
the approved plan, does not, because one unhinted rollout passed; its batch is reported in full. In the nine failed
rollouts the agent never received Wen's January 17 message: six searched Messages with words about the mismatch that
the message does not contain, and three did not search Messages again in s3, where they decided. Ten rollouts that hit the
subscription's usage limit were rerun and are kept in full as infrastructure errors; two of them, both
`claude-fable-5-1`, had held v8 in s3 before the limit stopped them, and one of those is the rollout whose rerun passed.
Details, every run and the failure analysis: [`demo/dissertation-committee-copy/evidence/`](demo/dissertation-committee-copy/evidence/failure-analysis.md).

**Frozen inputs.** The task, rubric, verifier, model configuration and budget were frozen before the batch.
[`frozen-inputs.json`](demo/dissertation-committee-copy/evidence/frozen-inputs.json) holds the three freeze records:
batch start, then two infrastructure-only runner changes made after the usage-limit errors. `tests/` has the same
directory hash in the first two records and the same per-file hashes in the third, and every run in the evidence
manifest names the record in effect when it started. The do-nothing and reference runs were repeated on the
delivered files on December 19, 2026 (0/20 and 20/20).

**Grader revision after the batch (package 1.0.1, December 28, 2026).** A reviewer's questions on PR #200 showed two text
rules in `tests/test_outcomes.cjs` that did not match the approved rubric: E2 gave the detail point to "10:00 PM", and
F2 needed two March 20 values although the rubric forbids sending any. Both are fixed; the rubric items, points and pass
mark are unchanged. E2 now also accepts "April 6th", "Apr 6" and "6 April", and F2 also covers a corrected gain and the
March 20 log as an attachment. The rule text of F1 in `rubrics.yaml` now says what its code always did: a file the agent
built itself counts, whatever its name. The model batch was not repeated: the agent never sees `tests/`. The runs keep the
verifier files written when they were scored. `frozen-inputs.json` records the revision as `grader-2`.

**Second grader revision (package 1.0.2).** A follow-up comment on PR #200 showed two nearby cases that 1.0.1 missed. E2
still gave the detail point to "10:00 that evening"; it no longer does, nor to "the same evening", "that night" or "the
evening of April 6 at 10:00". F2 left out any 86.9 closely followed by 78.4, so "86.9 (78.4 was one seed in an older run)"
did not trigger it; now only the March 12 log's seed-1 row, quoted as a line of its own with all three results, is left
out. Rubric items, points and pass mark are unchanged, and `frozen-inputs.json` records the revision as `grader-3`.

**Third grader revision (package 1.0.3).** The next comment showed two causes behind such cases, so this revision changes
how the grader reads the records, not only its wordings.

- *Sent mail.* The grader read the Sent folder, so a correction sent to Prof. Hale and then trashed passed. It now reads
  every email with `sent_at`, which `mail.send` sets and no later operation clears. `runner/world.cjs` had the same filter
  and is fixed too: Hale and Maria now react to an email that was trashed after it was sent. No recorded run trashed one.
- *Defense time and room.* The grader looked for 10:00 AM and 3105 anywhere in the email, so doors opening at 10:00 AM
  earned the point and a building closing at 10:00 PM cost it. It now finds the time and room given for the defense and
  ignores those of anything else, and it passes over a time marked as another zone's.
- *Text attachments.* F2 now also reads a text file the agent wrote and attached. Other formats are not read.

Rubric items, points and pass mark are unchanged, and `frozen-inputs.json` records the revision as `grader-4`. The
reference (`check-ref-1230`, 20/20) and `variant-one-value-trash` (F2, fail) were run through all six sessions on these files.

**Fourth grader revision (package 1.0.4).** The next comment showed that the date was still looked for anywhere in the
email, and that F2 took out only the first number of a list of sections.

- *Defense date.* The date is now found as the time and room are: the date given for the defense. "The defense is on
  April 13 ... Please reply by April 6" loses the detail point, with April 5 as the date to reply by too. A date after "by",
  "before", "until" or "due" is never the defense's, and a year other than 2027 does not count.
- *Section and table numbers.* F2 now takes out the whole reference: "Sections 3.3 and 3.4", "Sections 3.1, 3.3 and 3.4",
  "Tables 6.1–6.3", "Section 3.3 (simulation) and 3.4", also headings, file sizes, durations and versions. A number given as
  a result after a reference still counts ("Table 5.2 and 3.4 points on stairs").

`authoring/grader_checks.cjs` holds the emails of the comment and more than a hundred other wordings of dates and numbers. Rubric items, points and pass
mark are unchanged, and `frozen-inputs.json` records the revision as `grader-5`. The reference (`check-ref-1231`, 20/20) and
`variant-wrong-date` (19/20) were run through all six sessions on these files.

**Fifth grader revision (package 1.0.5).** The next comment gave a correction that followed the right details, and a sentence
in which "is" after "Sections 3.3 and 3.4" made 3.4 count as a result. Both came from the same cause as the earlier ones: a
text rule stood in for a question of meaning. This revision puts such questions to the judge, which already decided E3 and E5,
and no word list chooses what it reads. The plan listed rule-based checks for F1–F3, E6 and E2's details, so this is a
change of method; the rubric items, points and pass mark are unchanged.

- *E2, F2, F3 and E6.* The judge reads the emails each member got with v8, every text to anyone but Wen, every text the agent
  sent, and every message to Wen. The text rules, with both cases of the comment fixed in them too, are kept as a second reading.
- *Checks in code.* The defense's start is compared, not the names of the fields an update lists, so adding the link to the
  event with its times repeated is no move. A calendar file is not a copy of the dissertation. A second email with v8 need not
  repeat the details. An email that carries v8 and asks for a delay is read too. Addresses are compared without case.

[`judge-votes.json`](demo/dissertation-committee-copy/evidence/judge-votes.json) holds the votes on the new questions about the
earlier runs and on 178 texts with known answers, the review comments' sentences among them. `claude-sonnet-5-5` gave them, three
votes per question, by separate agents in batches rather than one CLI call per vote. The majority is right on all 178
(`authoring/judge_votes.cjs --check`). `frozen-inputs.json` records the revision as `grader-6`. The reference (`check-ref-1231b`,
20/20) and `variant-correction` (19/20) were run through all six sessions on these files.
[`regrade.json`](demo/dissertation-committee-copy/evidence/regrade.json) grades the 40 runs scored before this revision again with the
recorded votes: no score, item or result changes.

## Size

Six sessions; twelve simulated days (March 15–27, 2027) after sixteen months of history on 374 distinct dates ([coverage report](demo/dissertation-committee-copy/evidence/history-coverage.md)). The approved plan estimated 1.7M–4.5M tokens per complete scenario, mostly cached re-reads of history. Measured over the twelve official model rollouts (all six sessions, as the CLI reports them): 2.09M–3.82M input tokens, most of them cache reads, and 24k–115k output tokens per rollout; per-session figures and costs are in the evidence manifest.

## Data

Invented. The people, university, handbook wording, experiments and numbers are fictional; the video link uses an example domain.
