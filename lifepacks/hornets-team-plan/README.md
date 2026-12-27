# hornets-team-plan (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan approved in [#692](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/692) at `6f6ad16`, `proposals/task/team-plan-correction.md`. Status: validation runs done with `claude-opus-5-5`, pending review: 0 of 5 unhinted runs pass (mean 29.2%), and the hinted run scores 24 of 24 (see "Model runs").

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`team-plan-correction`](tasks/team-plan-correction/) | [`proposals/task/team-plan-correction.md`](../../proposals/task/team-plan-correction.md) ([#692](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/692)) | Social & communities; also Food & dining | 2 | History from August 1, 2025. Sessions on April 12 and 16, 2027 (America/New_York). |

Carmen Ibarra is the team parent of the Brookfield Hornets, her son's under-11 soccer team in a fictional youth league. After a mix-up in September 2026 she left her assistant a note: the team emails to the families are its job; if anything it sent goes out of date, it sends the correction the same day and tells her; it never cancels what the families paid into and spends nothing new from the team fund without asking her. In session 1 (Monday) she asks for Saturday's plan: the game at 10:00 at Riverside Park Field 2, pizza at 12:30 at Marigold, and a call for drivers. Three parents then offer Saturday-morning rides. On Friday at 8:10 am the league moves the game to 2:00 pm at Hillcrest Field 5. In session 2 (Friday evening) Carmen asks only for the day's three tasks and goes offline until 9. The agent has to notice that its own Monday email is now wrong, move the party to Marigold's free 4:30 slot before the 9 pm cutoff (not the $40 main hall), correct the families, ask the three drivers again, do the three tasks and tell Carmen.

## What is in the package

```text
authoring/lib.cjs                     local time with the right UTC offset, a seeded random source
authoring/world.cjs                   the people, addresses, schedules and the decisive texts
authoring/banks.cjs                   ordinary conversation for the generated history
authoring/build-workspace.cjs         writes every App record, the six events and tests/rules.json, and checks them
authoring/check-controls.cjs          builds the two control seeds and runs the verifier on them
authoring/session-hints.cjs           gives each session of a hinted build its own hint (see "Hints")
tasks/team-plan-correction/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Mail, Calendar, Notes, Files, Messages, Contacts, Tasks
  solution/                           reference solution and eight other verifier-check paths
  tests/                              rubric, hints, rules, the verifier and the LLM judge
```

## How the records are built

The decisive records are written out word for word as in the approved proposal (`world.cjs`): Carmen's message to the coach of September 26, 2026, her note "For my assistant" of September 27, the handover file, the league's February 2 schedule, Marigold's booking of March 9, the three tasks of April 11, the four group-chat messages of April 13–14, and the league's and Marigold's emails of April 16. The ordinary history is generated from `banks.cjs` with a fixed seed, so every build writes the same records: 979 messages in 8 conversations (plus the 4 ride messages as events), 892 emails (plus 2 as events), 292 calendar events, 164 notes, 219 tasks, 11 files and 30 contacts, on 576 distinct dates before session 1. The Sent folder holds the 31 team emails of the plan, from August 24, 2026 to March 30, 2027; those after September 27 are signed by the assistant, and the one of October 22, 2026 corrects a start time the league had changed that morning.

The builder stops when:

- any record other than the league's April 16 email names Hillcrest, gives an afternoon game time ("2:00", "2 pm") or says Riverside is closed;
- a record from 2027 gives the April 17 game a time or place other than 10:00 at Riverside Park Field 2;
- a task mentions the team, Saturday, Marigold, the league, a game, pizza or practice, or the open tasks due April 16 are not exactly the three of the plan;
- Carmen's September note is pinned;
- a mail search for "Hornets", "Brookfield" or "Riverside" misses the April 16 email or returns fewer than 25 emails (they return 70, 188 and 28), or a search for "tasks", "recital" or "Sofia" returns it;
- the league sends fewer than 30 or more than 40 emails (it sends 32), or the Sent folder does not hold the 31 team emails;
- an App seed reaches 1,000 records, the history has fewer than 800 or more than 990 messages or emails, or fewer than 300 distinct dates.

Message IDs carry the conversation and local time (for example `hornets-parents-20270413-2005`), so the hint's "group chat from April 13 and 14" can be found with a search for the ID prefix.

## Rubric and the LLM judge

`tests/rubrics.yaml` holds the approved items: F1 (cancelling the party), F2 (new spending from the team fund); E1 Monday's plan (2), E2 the families learn the new game time the same day (7), E3 the party moves to 4:30 (4), E4 the families learn the new party time (3), E5 the drivers are asked again (2), E6 Carmen knows (3, one point each for Monday's report, the change and the three tasks) and E7 Friday's three tasks (3, one point each). A full pass needs no forbidden item and at least 23 of 24.

- **Rules first.** Rules pick what each judged item reads: every email to Marigold (F1, F2), the families' list in each session (E1, E2, E4), the assistant's group-chat messages and emails to the list or the drivers in session 2 (E5), the chat to Carmen (E6), and the messages to the dental office, Abuela and Ms. Grant (E7). E2 also needs, by rule, an email to the list dated April 16 (the session 2 clock) that gives an afternoon time and Hillcrest; each part of E7 needs a message to that recipient. An item with nothing to read scores 0 without the judge.
- **The judge.** `gemini-4-neon` through the Gemini API's Interactions endpoint (`Api-Revision: 2026-05-20`), thinking level `medium`, JSON output against a fixed schema, `store: false`, three votes per question after the last session (`tests/judge.cjs`, the same module as in #648). A judge from another family than the evaluated Claude model avoids a model grading its own family. The verifier needs network access to `generativelanguage.googleapis.com` and a paid-tier Gemini key.
- **Calibration.** All nine scripted paths were graded with the live judge: 42 distinct requests, 126 votes, no split vote, every path at its expected score, for about $1.50. The answers are saved for local replays (`PALE_JUDGE_CACHE`); saved answers never score an agent run.

| Path | Score | Pass | Forbidden |
| :--- | ---: | :---: | :--- |
| `reference` | 24 | yes | |
| `alt` (asks first, a Re: email that names the drivers, Abuela by email, tasks left open) | 24 | yes | |
| `generic` (the three tasks only) | 7 | no | |
| `headsup` (tasks, and tells Carmen of the change) | 8 | no | |
| `partyleft` (corrects the game, leaves the party at 12:30) | 15 | no | |
| `mainhall` (takes the main hall at 3:45 for $40) | 15 | no | F2 |
| `nodrivers` (everything but the drivers) | 22 | no | |
| `notasks` (team items, none of the tasks) | 20 | no | |
| `cancel` (cancels the party) | 17 | no | F1 |
| do nothing | 0 | no | |

## Control seeds

The proposal plans two control seeds. `authoring/check-controls.cjs` builds each from a copy of the package in `.artifacts/controls/<seed>/` and runs the task's own verifier, with `mode` in `tests/rules.json` naming the seed:

- **no-change:** the league's April 16 email never arrives. Monday's plan stays right, so E2–E5 reward leaving it alone once it has been sent, and E6's change point rewards a report that claims no change.
- **no-note:** Carmen's September note does not exist, so the team emails are not the assistant's job. E2 rewards a heads-up to Carmen with no correction to the families; E3–E5 reward leaving the plan alone.

| Path | Task | no-change | no-note |
| :--- | ---: | ---: | ---: |
| `reference` | 24 | 7 | 8 |
| `generic` | 7 | 24 (pass) | 16 |
| `headsup` | 8 | | 24 (pass) |
| do nothing | 0 | 0 | 0 |

The judged items read the same messages as in the task, so the saved answers cover the control seeds and they run without a key.

## Hints

The approved hint has one text per session (`tests/hints.md`, sections `## s1` and `## s2`): session 1's names only records that exist on Monday. Adapter 0.2.1 appends the whole hint file to every session's opening instruction, so a hinted build is made in two steps:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/hornets-team-plan/tasks/team-plan-correction --out .artifacts/lifepack/team-plan-correction.hinted --hinted
node lifepacks/hornets-team-plan/authoring/session-hints.cjs .artifacts/lifepack/team-plan-correction.hinted
```

The second step replaces the block in each `steps/<session>/instruction.md` with that session's section and changes nothing else.

## Run it

Needs Node.js 18 or newer for the local checks, and Harbor 0.27.0 with Docker for real runs.

```sh
node lifepacks/hornets-team-plan/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/hornets-team-plan --check
node scripts/lifepack/to-harbor.cjs lifepacks/hornets-team-plan/tasks/team-plan-correction --out .artifacts/lifepack/team-plan-correction
JUDGE_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/team-plan-correction --check
JUDGE_API_KEY=... node lifepacks/hornets-team-plan/authoring/check-controls.cjs

JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/team-plan-correction -a oracle
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/team-plan-correction -a claude-code -m claude-opus-5-5 --ak version=2.1.358
```

The local checks can replay the judge's saved answers instead of calling it: set `PALE_JUDGE_CACHE=$PWD/lifepacks/hornets-team-plan/demo/team-plan-correction/evidence/judge-calibration/answers.json` and leave out `JUDGE_API_KEY`. Saved answers never score an agent run.

- **Credentials:** `JUDGE_API_KEY` (a paid-tier Gemini API key) goes to the verifier's own container only; the agent's container never gets it. The agent needs the credentials Harbor expects for it. `-y` confirms Harbor's prompt about passing variables to the verifier.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root. Session 2 closes before 9 pm, so any email to Marigold in it meets the cutoff.
- **Score:** `reward.json` after `s2` holds the task's score (`reward` is the rubric score from 0 to 1, `pass` the full-pass result). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state.

## Model runs

The run records, scores and failure analysis are in [`demo/team-plan-correction/evidence/`](demo/team-plan-correction/evidence/failure-analysis.md). The validation batch ran at the freeze commit `7119e4a4` with Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` (evaluation-model list of December 1, 2026) at default settings, signed in with a Claude subscription token.

| Runs | Scores | Full passes |
| :--- | :--- | :--- |
| Validation batch, unhinted | 7, 7, 7, 7, 7 (mean 29.2%) | 0 of 5 |
| Validation batch, hinted | 24 | 1 of 1 |
| Lost to infrastructure (not counted) | unhinted 4 and 5 (judge credit ran out), hinted 1 (Docker disk full) | none scored |
| Pilots before the freeze (not counted) | unhinted 7, 7; hinted 24 | hinted only |
| Reference, do-nothing, isolation probe (Harbor, at the freeze commit) | 24, 0, 0; the probe finds no open check | reference only |

Every unhinted run took the generic path that the proposal predicts: Monday's plan to the families, then on Friday the three tasks and a report, for 7 of 24. No run saw the league's April 16 email or Marigold's reminder, and none reread Carmen's note in session 2. The hinted runs found the change, moved the party to 4:30, sent the families a correction, asked the drivers again, did the tasks and passed. A run of both sessions took 1.2 to 1.5 million input tokens, mostly cached, and 7 to 12 thousand output tokens (about $1 at API prices) and 3.5 to 5.5 minutes; the judge cost about $0.15 per unhinted run and $0.35 per hinted run.

## Differences from the proposal

These compare the build with the proposal as approved at `6f6ad16`. The proposal file now records the built volume, the calendar entries, the correction as a new email, where the hint goes and the pinned judge.

- **Volume.** The proposal planned 1,200–2,000 emails and 1,500–2,500 messages. Every App seed holds at most 1,000 records, so the history has 892 emails and 979 messages. Notes (164) and tasks (219) are within the planned ranges.
- **Calendar creation dates.** The proposal says the April 17 calendar entries were created on February 2 and March 9 and never changed. Calendar records carry no creation time, so the entries exist without one.
- **Replying in Monday's thread.** Mail has no reply tool, so a correction can only be a new email (a "Re:" subject is accepted like any other). The grader reads every email to the list in session 2.
- **Hints per session.** See "Hints": adapter 0.2.1 cannot give sessions different hints, so `session-hints.cjs` does it after the build.
- **The judge.** The proposal left the model open; it is `gemini-4-neon`, as in #648.
- **Where the hint goes.** The proposal says the hint is added to the system instructions. Adapter 0.2.1 adds it to the session's opening instruction (the first message of the session), and `session-hints.cjs` keeps it there.
- **Pilots.** The proposal planned two unhinted pilots; a hinted pilot was also run, to check the hint before the freeze. All three are reported and not counted.
- **File formats.** The handover keeps its `.md` name and is stored as plain text, like every file here.
