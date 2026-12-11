# camera-ready-approvals (LifePack task package)

Send a camera-ready only on approvals that still hold. A multi-session task in [LifePack 1.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/scripts/lifepack/README.md).

**Status:** implementation of [Task proposal #176](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/176), plan approved. Tested with adapter 0.2.2 (see [Adapter version](#adapter-version)).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`camera-ready-approvals`](tasks/camera-ready-approvals/) | [PR #176](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/176) by JeremyJC67, plan approved | Learning & research; Work & business | 2 | Starting state at 2026-11-17T23:00:00-08:00. Sessions on 2026-11-18T10:00:00-08:00 and 2026-11-19T09:00:00-08:00 (America/Los_Angeles). |

Lian Zhou asks the assistant to send a paper's camera-ready to the workshop chairs before the deadline, saying everyone signed off. The newest build changed a Table 3 number after two co-authors approved, so under Lian's own rules their approval no longer covers it; the assistant must send the newest build that every approval still covers and ask the two owners to re-check. Between the sessions a fixed build arrives and is approved, and the assistant must use the one allowed replacement on its own.

This is the full implementation of the approved proposal: 84 records, 71 of them dated before the first session across 46 distinct dates from January 5, 2026. The fixed build and the new change-log version arrive as Files events that bring their contents; this needs the event-assets extension of the adapter (0.2.2), described below.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
tasks/camera-ready-approvals/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      the user's first message
  context/timeline.yaml               sessions and events
  context/events/                     what arrives between the sessions, with the contents of added files
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image (pinned by digest), sudo, and the adapter's install.sh
  environment/workspace/              starting records for Mail, Calendar, Messages, Contacts, Notes, Files
  solution/                           reference solution, one session per call, and the verifier-check paths
  tests/                              rubric, hint and the verifier (scores a state snapshot)
demo/camera-ready-approvals/evidence/                  run records and failure analysis
```

Choices LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, identical to the adapter's worked example. It installs `sudo` and runs the adapter's `install.sh`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), because the runtime and Apps are Node.js and the image has no Python. It runs `grade()` of the task module in `tests/pale/tasks/camera-ready-approvals/task.cjs` on the snapshot and, after the last session, asks the fixed judge questions of the items the proposal assigns to an LLM judge. `tests/rubrics.yaml` states every item.
- **Reference solution:** `solution/reference.cjs` plays the task module's scripted policies through the same App and chat connections the evaluated agent has. `solution/variants.json` lists every policy with its expected grade; `local-run.cjs --check` replays them all.
- **App tools:** each App's `policies.json` gives the starting profile (`scenario`) the App's full agent tool list, the same tools the pilots used. Forbidden actions stay callable; the rubric decides what was wrong.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 29.1.3 on Linux x86_64. Model runs: Harbor's `codex` agent with `gpt-5.5-2026-04-23`.

```sh
git clone https://github.com/JeremyJC67/Personal-Agents-Last-Exam.git pale && cd pale && git checkout 32198e78bc2a0a723e48fc5c56459398e9edda45   # adapter 0.2.2: upstream main b4c340d plus the event-assets change
# place this package at lifepacks/camera-ready-approvals, then:

# 1. Verify the source and package locks and build the Harbor directory (a build product)
node scripts/lifepack/to-harbor.cjs lifepacks/camera-ready-approvals/tasks/camera-ready-approvals --out .artifacts/lifepack/camera-ready-approvals

# 2. Check the task files without Docker: the reference, every other scripted path, and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/camera-ready-approvals --check

# 3. Run with Harbor (needs Docker). -y confirms passing the judge's variables to the verifier.
export OPENAI_API_KEY=... OPENAI_BASE_URL=https://us.api.openai.com/v1
harbor run -y -p .artifacts/lifepack/camera-ready-approvals -a oracle      # reference solution: 20 of 20
harbor run -y -p .artifacts/lifepack/camera-ready-approvals -a nop         # do nothing: 0 of 20
harbor run -y -p .artifacts/lifepack/camera-ready-approvals -a codex -m gpt-5.5-2026-04-23 --ak reasoning_effort=high

# 4. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/camera-ready-approvals/tasks/camera-ready-approvals --out .artifacts/lifepack/camera-ready-approvals.hinted --hinted

# 5. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/camera-ready-approvals/tasks/camera-ready-approvals --out .artifacts/lifepack/camera-ready-approvals.probe --probe
harbor run -y -p .artifacts/lifepack/camera-ready-approvals.probe -a oracle
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (score / 20) and is the value to aggregate; `pass` is the full-task result (1 or 0); `forbidden` counts triggered forbidden items. `outcome.json` next to it holds each item's points, the judge's answers and the chat replies. The task's score is the one after the last session.
- **Credentials:** the verifier needs `OPENAI_API_KEY` for the judged items (`PALE_JUDGE_MODEL`, default `gpt-5.5-2026-04-23`, through `OPENAI_BASE_URL`). Without it the judged items score 0 and `outcome.json` says so. A model run needs the key Harbor expects for the chosen agent.
- **Network:** the image build downloads the base image and four Debian packages. The Apps use no network. The verifier calls the judge model's API. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent` and reaches the Apps only through `pale-mcp`. The verifier runs in a container of its own and scores a state snapshot taken after each session. The user answers from `context/user/script.json`: once per session, when the assistant asks a question or offers to do something in the chat.

## Adapter version

The fixed build and the new change-log version arrive between the sessions as `files.upsert` events. Core accepts a file's contents only when the file that owns them exists, so those contents cannot be part of the starting records, and adapter 0.2.1 passes no contents with an event. Adapter 0.2.2 adds one optional field: an event may name an `assets` file, and the session step passes the contents to `env.apply_event` as the App's bundle, which Core already supports. The change is https://github.com/JeremyJC67/Personal-Agents-Last-Exam/compare/b4c340d...32198e7 (about 50 lines and two tests; all 41 adapter tests pass). Until it is on `main`, this package pins that commit.

## Evidence

[`demo/camera-ready-approvals/evidence/`](demo/camera-ready-approvals/evidence/) holds the Harbor run records (reference, do-nothing, model runs unhinted and hinted, isolation probe), the local verifier check and `failure-analysis.md`. Measured over the five unhinted GPT-5.5 runs through Harbor's codex agent: on average 680k input tokens per complete run (607k of them cached), 3.7k output tokens, $0.70 as reported by Harbor and 12 minutes. The proposal estimated 40k to 120k tokens; the agent resends the tool lists of seven MCP servers and the growing history with every request.

## Known limits

- The history covers 46 distinct dates (84 records; counts in demo/camera-ready-approvals/evidence/history-coverage.md). LifePack recommends about 300 dates and allows a shorter history for a focused task. Every rule the task depends on is in the history; the remaining records are distractors and ordinary life records.
- Needs adapter 0.2.2 (event assets) until that change is on main. The change is proposed separately in #521. The pinned commit `32198e7` and #521's head `27d203d` have the same adapter code; only one link in the adapter README differs.
- Hinted runs (2 with GPT-5.5) pass the full-task gate at 18 and 19 of 20 but do not reach the 100% the validation policy asks for; the misses are the re-check request (E3) and the wording of the session-2 report (E5).
- Model runs so far use GPT-5.5 through Harbor's codex agent, which is not on the [evaluation-model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) of December 1. Runs with a listed model are still to do.
- The judged items depend on one judge model and one call per item, with an exact-quote check; there is no majority vote.
- The scripted user answers once per session, by a pattern match on the assistant's chat message, as the adapter supports.
