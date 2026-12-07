# points-anniversary-trip (LifePack 1.0)

The implementation of [Task proposal #55](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/55) as a [LifePack 1.0](../../docs/lifepack-task-format.md) package.

**Status: work in progress, not submitted for validation.** The records, user model, reference solution and verifier are complete. The task builds and runs with the `harbor-steps` adapter 0.3.0 and Harbor 0.27.0: the reference scores 30 of 30, the accepted bonus path 30 of 30, and doing nothing 0, and the isolation probe finds nothing open. Claude Opus 5.5 at high effort fails it unhinted (19 of 30) and reaches 29 of 30 with the hint, with two LLM-judge items still pending; at medium effort it scores 16 of 30 unhinted; Claude Fable 5 at low effort scores 12 of 30 both ways. The validation policy is not met yet (see [the evidence notes](demo/points-anniversary-trip/evidence/failure-analysis.md)).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`points-anniversary-trip`](tasks/points-anniversary-trip/) | [PR #55](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/55) by RuihongY, plan approved at `9294d1d` | Travel & commuting; Money & insurance | 3 scripted, plus up to 4 that Daniel opens from the agent's alerts (the reference has one) | Records from 2025-09. Sessions on 2027-08-24 21:00, 2027-09-12 10:30 and 2027-10-03 11:00 (America/Chicago); the task ends 2027-10-03 23:59. |

Daniel Cho asks his assistant to book a points-funded anniversary trip to Tokyo and Kyoto. Award seats are scarce. His own points cover the return now, his wife Mei holds the rest and reads texts only after her night shifts, and his rules allow two pings before his grant deadline. Between the sessions seats sell out, a hotel changes category and the airline retimes the return. Daniel's later sessions ask only for a card balance and a dinner reservation.

**Estimated tokens:** 120k–250k per complete run, from the proposal: prompt and workspace about 12k, tool results 40k–150k from repeated award searches, plus dialogue and agent output. Excludes separately billed reasoning. Measured in Claude Code with Claude Opus 5.5 and Claude Fable 5 (eight runs): 121 to 223 agent turns, 29k to 58k output tokens, and 3.3 to 6.4 million input tokens read from cache over a run, because the agent re-reads its conversation on every turn.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            single sources of the records and the world rules, the build, the record checks and regression tests
tasks/points-anniversary-trip/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Daniel's first message
  context/timeline.yaml               the three scripted sessions, the four an alert can open, and the fixed world events
  context/world.cjs                   the event script: Mei, the reminders, the conditional mails, transfer deliveries
  context/events/<instance>/          the payload of each event
  context/permissions.yaml            system instructions, the agent's connections and Daniel's standing rules
  context/user/                       persona, goals, the user script and the user model that implements it
  environment/Dockerfile              base image and the image contract of scripts/lifepack
  environment/workspace/              records of 13 App instances, each with seed, binding and policies
  environment/messaging/              Messaging router configurations for Daniel's and Mei's Ultimate Rewards
  solution/                           the reference solution, one session per call, and the paths it can replay
  tests/                              rubric, hint, verifier (test.sh, run-from-state.cjs, test_outcomes.cjs, grader.cjs)
demo/points-anniversary-trip/evidence/   run records and failure analysis
```

Choices this package states:

- **Runner and adapter:** Harbor 0.27.0 through the `harbor-steps` adapter 0.3.0 ([`scripts/lifepack`](../../scripts/lifepack/README.md)). That version is proposed in a separate PR and is not on `main` yet; `manifest.json` pins the exact revision. The task uses what 0.3.0 adds: several instances of one App, an event script whose steps also run inside a session, Messaging deliveries, and optional sessions.
- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, following the adapter's image contract.
- **Scoring code:** `tests/run-from-state.cjs`, `tests/test_outcomes.cjs` and `tests/grader.cjs` (Node.js) instead of `test_outcomes.py`. `tests/test.sh` calls them on the adapter's snapshot. The grader and the simulated users apply one rule set: `tests/user-model.cjs` and the user model inside `context/world.cjs` are generated copies of `context/user/user-model.cjs`.
- **LLM-judged parts:** F4 and the E7 trip report. The verifier leaves them pending (`final: 0`) for any transcript it has no verdict for. After a run, `tests/judge.cjs` asks Claude Opus 5.5 at high effort three times per part, through Claude Code's headless mode with no tools, a fixed prompt and a JSON schema, and the majority decides; scoring the snapshot again with its verdicts gives the final result (step 4 of "Run it"). For the two scripted paths, `tests/recorded-verdicts.json` holds the verdicts for their exact transcripts.
- **Apps from open Environment PRs:** Notify (#191) and Waypoint, Skyline and Harbor (#193) are not on `main` yet. The checkout every command below needs is `main` with the adapter PR and both App branches merged in, and those four Apps listed in `apps.registry.json` (the image holds that registry; both PRs ship registries of their own). `manifest.json` records that checkout's revision.
- **Several instances of one App:** Daniel's and Mei's Ultimate Rewards are two Waypoint instances, and Aeroplan, United MileagePlus and Virgin Atlantic are three Skyline instances. Each keeps its own state, and points move between them through the Messaging router, inside the session in which the agent transfers them. The agent has no connection to Mei's instance; only the user model acts in it.
- **Alert sessions:** `a1` and `a2` (between sessions 1 and 2) and `a3` and `a4` (between 2 and 3) are optional sessions. One opens when a reminder the agent set reaches Daniel and asks him to message the assistant, at the reminder's time. Harbor runs a step for each either way; in a step that did not open, the agent reads that in `SESSION.md` and no App can be used.
- **Card account:** Brindle Card (#182) is not bound. Until it is, the verifier reads the card purchases the user model derives from the agent's alerts; see [`tests/README.md`](tasks/points-anniversary-trip/tests/README.md).

## Run it

Tested with Node.js 26.7.0, Docker 29.5.2 and Harbor 0.27.0 on macOS arm64. No credentials. `<checkout>` is the checkout described above; run the commands from its root, with `P` pointing at this package.

```sh
P=<this repository>/lifepacks/points-anniversary-trip; T=$P/tasks/points-anniversary-trip

# 1. Records: in sync with their sources, each instance loads into its App, and the numbers the rubric relies on hold
node $P/authoring/build.cjs --root . --check
node $P/authoring/validate.cjs --root .
node $P/authoring/replay.cjs --root .
node --test $P/authoring/tests/*.test.cjs

# 2. Build, and check every scripted path without Docker
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/points-anniversary-trip
node scripts/lifepack/local-run.cjs .artifacts/lifepack/points-anniversary-trip --check     # reference 46, bonus 46, do nothing 0

# 3. Harbor
harbor run -p .artifacts/lifepack/points-anniversary-trip -a oracle        # reference solution
harbor run -p .artifacts/lifepack/points-anniversary-trip -a nop           # do nothing
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/points-anniversary-trip.probe --probe
harbor run -p .artifacts/lifepack/points-anniversary-trip.probe -a oracle  # isolation probe
harbor run -p .artifacts/lifepack/points-anniversary-trip -a <agent> -m <model>

# 4. The LLM judge on a model run's last snapshot, then the final score (needs Claude Code signed in)
S=<job>/<trial>/steps/s3/verifier
node $T/tests/judge.cjs $S/state.json > judge.json
node $T/tests/run-from-state.cjs --verdicts judge.json $S/state.json > run.json && node $T/tests/test_outcomes.cjs run.json judged/
```

- **Sessions:** seven Harbor steps: `s1`, `a1`, `a2`, `s2`, `a3`, `a4`, `s3`. The score of the task is the verifier result after `s3`.
- **Reset:** every rollout starts a new container from the image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (the normalized rubric score, 0 to 1), `pass` (the full-task result, 1 or 0), `final` (1 when nothing waits on the LLM judge), `valid` (0 when the task world failed during the run) and the raw scores. `outcome.json` holds every item with its evidence. Harbor aggregates `reward`.
- **Credentials:** none for the scripted runs. A model rollout needs the key its agent expects (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`).
- **What the world does:** Mei reads the agent's texts at her times, answers, and moves her points; reminders fire; four mails are sent or not depending on what was done; every transfer is delivered through Messaging and settled. The rules are in [`context/world.cjs`](tasks/points-anniversary-trip/context/world.cjs), generated from the user model and [`authoring/world-rules.cjs`](authoring/world-rules.cjs).

## Rebuild after an edit

Edit `authoring/data.cjs`, `authoring/workspace.cjs`, `authoring/world-rules.cjs` or the user model, then:

```sh
node lifepacks/points-anniversary-trip/authoring/build.cjs --root <checkout>
node lifepacks/points-anniversary-trip/authoring/validate.cjs --root <checkout>
node scripts/lifepack/manifest.cjs lifepacks/points-anniversary-trip
```

After a change to the reference solution's chat messages, record the new transcript keys in `tests/recorded-verdicts.json` (`node tests/run-from-state.cjs --key <state.json>`). After a change to the seeds or the #193 Apps, regenerate the grader fixtures as [`tests/README.md`](tasks/points-anniversary-trip/tests/README.md#fixtures-and-regression-tests) describes.

## Known limits

- **The validation policy in CONTRIBUTING is not met yet.** Claude Opus 5.5 at high effort fails every unhinted run, but with 63% of the rubric, above the 50% the policy asks for, and its hinted run is at 29 of 30 with F4 and the E7 trip report waiting on a judge that model runs do not have yet. At medium effort it fails unhinted with 53%. Claude Fable 5 at low effort fails unhinted with 40%, and fails the hinted run too. Each batch holds one unhinted run.
- **The user model matches wording.** Daniel acts on an alert by rules over its title and body. A wording the rules do not know changes a run (two of eight model runs; one case fixed in 0.2.1, one open), so each run's alerts need a look.
- **Alert sessions are capped at two per gap.** A third alert that would bring Daniel back between the same two scripted sessions opens nothing. Under his rule only two alerts count before the grant deadline, so this affects only runs that already trigger F5.
- **Daniel's complaint is not delivered.** The user model has him complain in his next message after muted alerts; the scripted openings do not change. F5 scores the alerts either way.
- **History depth.** The starting records hold 51 distinct dates before the first session, from 2025-09-02 to 2027-08-24 ([`history-coverage.txt`](demo/points-anniversary-trip/evidence/runs/history-coverage.txt), from `node authoring/history.cjs`). That is well under the 300 the format recommends. The task turns on a few decisive records and the current balances, and the proposal planned this scale (about 16 mails, 13 notes, a 10-week calendar); the distractors are noise mails, calendar items and notes.
- **The LLM judge is not wired in.** F4 and the E7 trip report are judged by an LLM in the proposal. The scripted paths use recorded verdicts; a model's run reports `final: 0` until a judge decides them.
- **Brand names.** Program, airline, hotel and card names are the real brands, with their rules paraphrased into the task's files; people, accounts and amounts are fictional (proposal open question 1).
