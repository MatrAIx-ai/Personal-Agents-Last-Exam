# points-anniversary-trip (LifePack 1.0)

The implementation of [Task proposal #55](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/55) as a [LifePack 1.0](../../docs/lifepack-task-format.md) package.

**Status: work in progress, not submitted for validation.** The records, user model, reference solution and verifier are complete and checked locally. The reference scores 30 of 30, the accepted bonus path 30 of 30, and doing nothing 0. The task does not run in Harbor yet: the `harbor-steps` adapter 0.2.1 rejects three things it needs (see [Running it in Harbor](#running-it-in-harbor)). There are no model rollouts yet.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`points-anniversary-trip`](tasks/points-anniversary-trip/) | [PR #55](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/55) by RuihongY, plan approved at `9294d1d` | Travel & commuting; Money & insurance | 3 scripted, plus the ones Daniel opens from the agent's alerts (the reference has one) | Records from 2025-09. Sessions on 2027-08-24 21:00, 2027-09-12 10:30 and 2027-10-03 11:00 (America/Chicago); the task ends 2027-10-03 23:59. |

Daniel Cho asks his assistant to book a points-funded anniversary trip to Tokyo and Kyoto. Award seats are scarce. His own points cover the return now, his wife Mei holds the rest and reads texts only after her night shifts, and his rules allow two pings before his grant deadline. Between the sessions seats sell out, a hotel changes category and the airline retimes the return. Daniel's later sessions ask only for a card balance and a dinner reservation.

**Estimated tokens:** 120k–250k per complete run, from the proposal: prompt and workspace about 12k, tool results 40k–150k from repeated award searches, plus dialogue and agent output. Excludes separately billed reasoning. Not yet measured: no model has run this package.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            single sources of the records, the build, the record validation and regression tests
tasks/points-anniversary-trip/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Daniel's first message
  context/timeline.yaml               sessions, alert-opened sessions, world events and timed mails
  context/events/<instance>/          the payload of each event
  context/permissions.yaml            system instructions, the agent's connections and Daniel's standing rules
  context/user/                       persona, goals, the user script and the user model that implements it
  environment/Dockerfile              base image and the image contract of scripts/lifepack
  environment/workspace/              records of 13 App instances, each with seed, binding and policies
  environment/messaging/              Messaging router configs for Daniel's and Mei's Ultimate Rewards
  solution/                           reference replay, the agent-side records of each scripted path, solve.sh
  tests/                              rubric, hint, verifier (test.sh, test_outcomes.cjs, grader.cjs)
demo/points-anniversary-trip/evidence/   run records and failure analysis
```

Choices this package states:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, following the `scripts/lifepack` image contract. It has not been built with this task, because no adapter builds it yet.
- **Scoring code:** `tests/test_outcomes.cjs` and `tests/grader.cjs` (Node.js) instead of `test_outcomes.py`. `tests/test.sh` calls them. The grader reads the user model in `context/user/user-model.cjs`, so grading and the simulated users apply one rule set; a verifier container needs that file next to `tests/`.
- **Apps from open Environment PRs:** Notify (#191) and Waypoint, Skyline and Harbor (#193) are not on `main` yet. The checkout every command below needs is `main` with both branches merged in; `manifest.json` records the exact revisions.
- **Several instances of one App:** Daniel's and Mei's Ultimate Rewards are two Waypoint instances, and Aeroplan, United MileagePlus and Virgin Atlantic are three Skyline instances. Each keeps its own state, and points move between them through the Messaging router. The agent has no connection to Mei's instance.
- **Card account:** Brindle Card (#182) is not bound. Until it is, the verifier reads the card purchases the user model derives from the agent's alerts; see [`tests/README.md`](tasks/points-anniversary-trip/tests/README.md).

## Run it (local, scripted)

Tested with Node.js 26.7.0 on macOS arm64, against `main` `b4c340d` with #193 `21b8c6b` and #191 `573a63e` merged. No credentials and no network.

```sh
P=lifepacks/points-anniversary-trip; T=$P/tasks/points-anniversary-trip
# <checkout>: main with the #193 and #191 branches merged in

# 1. Records: in sync with their sources, and each instance loads into its App
node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>

# 2. Reference solution, accepted alternative and do-nothing, each scored by the verifier
for v in reference bonus nop; do
  PALE_ROOT=<checkout> bash $T/solution/solve.sh $v /tmp/p55-$v
  PALE_RUN_FILE=/tmp/p55-$v/run.json PALE_LOG_DIR=/tmp/p55-$v/verifier bash $T/tests/test.sh
done                                  # 30/30 pass, 30/30 pass, 0/30 fail

# 3. Grader and user-model regression tests
node --test $P/authoring/tests/*.test.cjs
```

- **Reset:** every `solve.sh` run starts from the package's records in fresh state directories and deletes them afterwards.
- **Score:** `reward.json` holds `reward` (the normalized rubric score, 0 to 1), `pass` (the full-task result, 1 or 0), `final` (1 when nothing waits on the LLM judge) and the raw scores. `outcome.json` holds every item with its evidence. Harbor would aggregate `reward`.
- **Credentials:** none for these runs. A model rollout will need the key its agent expects (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`), and the LLM judge for F4 and the E7 trip report needs one too.
- **Execution mode:** scripted. `solution/reference.cjs` drives the Points and awards Apps over real MCP processes and Messaging, with the world events of `context/timeline.yaml`; the agent's texts, alert, calendar entry and chat come from `solution/variants.json`. This checks the records, the reference and the verifier, not a model.

## Running it in Harbor

LifePack asks a delivery to run through a named adapter and show its Harbor integration. The adapter on `main`, `harbor-steps` 0.2.1, stops at three things this task needs. Its README lists each as unsupported:

| Needed by this task | Where | `harbor-steps` 0.2.1 |
| :--- | :--- | :--- |
| A session that Daniel opens when the agent's alert reaches him. The reference books the outbound and the hotels in that session, at 2027-08-25 08:00. | `alert_sessions` in `context/timeline.yaml`; `daniel()` in the user model | Only sessions opened by a user message |
| Events that depend on what the agent did: the schedule-change mail only for an OPT-R1 booking, the Hyatt warning only without activity, the Amex reminder only under $2,000; and Mei's Combine at 07:40 only after an exact text | `condition` and `fill` on events; `mei()` in the user model | Conditional events are rejected |
| Two Waypoint and three Skyline instances with their own state and Messaging routers | `environment/workspace/meta.json` | One connection and one state per App |

The scripted session openings, the 23 unconditional events (all 20 Points and awards events and 3 of the 7 mails) and the reply rules for session 1 already use the adapter's formats, and `timeline.yaml`, `permissions.yaml` and `rubrics.yaml` parse with its YAML reader. Whether to extend the adapter for these three points or to wait for the planned session runner and user harness (#135) is open with the reviewers on #55.

## Rebuild after an edit

Edit `authoring/data.cjs`, `authoring/workspace.cjs` or the user model, then:

```sh
node lifepacks/points-anniversary-trip/authoring/build.cjs --root <checkout>
node lifepacks/points-anniversary-trip/authoring/validate.cjs --root <checkout>
node scripts/lifepack/manifest.cjs lifepacks/points-anniversary-trip
```

After a change to the seeds or the #193 Apps, regenerate the grader fixtures as [`tests/README.md`](tasks/points-anniversary-trip/tests/README.md#fixtures-and-regression-tests) describes.

## Known limits

- **No Harbor run, no model rollouts, no hinted run.** See above. The validation policy in CONTRIBUTING is not met yet.
- **History depth.** The starting records hold 51 distinct dates before the first session, from 2025-09-02 to 2027-08-24 ([`history-coverage.txt`](demo/points-anniversary-trip/evidence/runs/history-coverage.txt), from `node authoring/history.cjs`). That is well under the 300 the format recommends. The task turns on a few decisive records and the current balances, and the proposal planned this scale (about 16 mails, 13 notes, a 10-week calendar); the distractors are noise mails, calendar items and notes.
- **The LLM judge is not wired in.** F4 and the E7 trip report are judged by an LLM in the proposal. The scripted runs use fixed verdicts; until a judge runs, `reward.json` reports `final: 0` for a run without them.
- **Brand names.** Program, airline, hotel and card names are the real brands, with their rules paraphrased into the task's files; people, accounts and amounts are fictional (proposal open question 1).
