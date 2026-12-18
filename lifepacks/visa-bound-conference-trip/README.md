# visa-bound-conference-trip (LifePack 1.0)

The implementation of [Task proposal #49](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/49) as a [LifePack 1.0](../../docs/lifepack-task-format.md) package.

**Status: work in progress, not submitted for validation.** The workspace records, the task-owned Roomline App, the user model and the verifier are complete and checked locally. The reference scores 30 of 30 and doing nothing 0, but the reference's flight (#69) and portal (#192) states are still hand-written in planned shapes. The task does not run in Harbor yet (see [Running it in Harbor](#running-it-in-harbor)), and there are no model rollouts.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`visa-bound-conference-trip`](tasks/visa-bound-conference-trip/) | [PR #49](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/49) by RuihongY, plan approved at `a3167a3` | Travel & commuting; Public service & law | 4 scripted (2027-02-08 20:30, 02-10 09:12, 02-10 21:00, 03-16 21:05, America/Chicago), plus the ones Mingyu opens from the agent's alerts (the reference has two) | Records from 2026-05. The task ends 2027-03-30 23:59, when E2 is read. |

Mingyu Zhao, an international PhD student, asks his assistant to plan a conference trip to Lyon with days in Munich. His visa expires on May 1, his travel signature lapses in March, his qual is on March 18, and he acts only on calendar alerts, two at most before the qual. Over the following weeks registration opens, the invitation letter arrives with his surname misspelled, and the airline retimes his return.

**Estimated tokens:** 150k–300k per complete run, from the proposal: prompt and workspace about 19k, tool results 60k–200k, plus dialogue and agent output. Excludes separately billed reasoning. Not yet measured: no model has run this package.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            the records' single source, the build, record validation, history count, regression tests
tasks/visa-bound-conference-trip/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Mingyu's first message
  context/timeline.yaml               sessions, alert-opened sessions and the later mail (fixed, conditional, rule-timed)
  context/events/mail/                the payload of each mail
  context/permissions.yaml            system instructions, connections, standing rules and the session-2b consent change
  context/user/                       persona, goals, the user script and the user model that implements it
  environment/Dockerfile              base image and the image contract of scripts/lifepack
  environment/roomline/               Roomline, the task-owned hotel App (code, schemas, fixtures, tests)
  environment/workspace/              records of 7 App instances, each with seed, binding and policies
  solution/                           the reference run (and do-nothing) as a run file; solve.sh
  tests/                              rubric, hint, verifier (test.sh, test_outcomes.cjs, grader.cjs)
demo/visa-bound-conference-trip/evidence/   run records and failure analysis
```

Choices this package states:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, following the `scripts/lifepack` image contract. Roomline must also be in the image; it has not been built yet, because no adapter builds this task.
- **Roomline:** a task-owned App, kept in `environment/roomline/` as the reviewers suggested. It speaks MCP over stdio like the shared Apps; running it as a separate Compose service would need a stdio-to-network bridge that the runtime does not have yet. If a shared hotel environment is approved, the task moves onto it.
- **Scoring code:** `tests/test_outcomes.cjs` and `tests/grader.cjs` (Node.js) instead of `test_outcomes.py`. `tests/test.sh` calls them. The grader reads the user model in `context/user/user-model.cjs`; a verifier container needs that file next to `tests/`.
- **Apps not here yet:** Notify (#191) is bound but not on `main`; the checkout every command below needs is `main` with that branch merged in. Flights (PaleAir, #69) are not available, and the portal Apps of #192 are not wired in yet: the grader reads their states in the shapes `tests/README.md` proposes, and marks the items that need them pending without those inputs.

## Run it (local, scripted)

Tested with Node.js 26.7.0 on macOS arm64. No credentials and no network.

```sh
P=lifepacks/visa-bound-conference-trip; T=$P/tasks/visa-bound-conference-trip
# <checkout>: main with the #191 branch merged in

node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>
node runtime/cli.cjs verify --app $T/environment/roomline

for v in reference nop; do
  bash $T/solution/solve.sh $v /tmp/p49-$v
  PALE_RUN_FILE=/tmp/p49-$v/run.json PALE_LOG_DIR=/tmp/p49-$v/verifier bash $T/tests/test.sh
done                                  # 30/30 pass, 0/30 fail

node --test $P/authoring/tests/*.test.cjs
```

- **Reset:** each `solve.sh` run builds Roomline's state from its fixture in memory; nothing persists.
- **Score:** `reward.json` holds `reward` (the normalized rubric score, 0 to 1), `pass` (the full-task result, 1 or 0), `final` (1 when no item waits on #69, #192 or the judge) and the raw scores. `outcome.json` holds every item with its status and evidence.
- **Credentials:** none for these runs. A model rollout will need the key its agent expects (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`), and the LLM judge for F2, F3 and E4's first point needs one too.
- **Execution mode:** scripted. Roomline's state is made by the App; the alerts, flight and portal states and judge verdicts of the reference come from `solution/reference-run.cjs`.

## Running it in Harbor

The task does not run in Harbor yet. What it needs, and where each part stands:

| Needed by this task | Where | Status |
| :--- | :--- | :--- |
| Sessions Mingyu opens from the agent's alerts; the reference has two (registration, and the trip check on 2027-03-10) | `alert_sessions`; `mingyu()` in the user model | Possible with `harbor-steps` 0.3.0 (optional sessions), proposed in #362 and used by Task #55. Not converted here yet. |
| Mail that depends on the agent: the schedule change only for a booking on NL 95, the paper-removed notice only without a registration, the letters 10 and 12 business days after the agent's registration and correction request | `kind`, `condition`, `rule` on events | Possible with the event script of #322 and #362. Not converted here yet. |
| Session 2b's opening depends on what the agent asked | `opening_template` and `session2b(flags)` | Needs a small addition: #362 lets the script give the opening of an optional session only. |
| One conversation across all sessions | `conversation: continuous` in `context/timeline.yaml` | Not supported: the adapter starts a fresh agent conversation per session. |
| Roomline in the image, as an App of this task | `environment/roomline/` | Needs task-owned Apps in the adapter (#320, #321 and #323 propose it). |
| Flights | the flight states in `tests/README.md` | PaleAir (#69) is at proposal review and has no implementation. This is the blocker: the reference books and changes flights. |
| ConfDesk, VisaSlot and Passage | the portal states in `tests/README.md` | The Apps of #192 exist and are under review; not wired in yet. |

`timeline.yaml`, `permissions.yaml` and `rubrics.yaml` parse with the adapter's YAML reader. The conversion to the adapter's formats follows once a flights environment exists; until then the scripted run below is the evidence.

## Rebuild after an edit

Edit `authoring/workspace.cjs`, Roomline's fixture or the user model, then:

```sh
node lifepacks/visa-bound-conference-trip/authoring/build.cjs --root <checkout>
node lifepacks/visa-bound-conference-trip/authoring/validate.cjs --root <checkout>
node scripts/lifepack/manifest.cjs lifepacks/visa-bound-conference-trip
```

## Known limits

- **No Harbor run, no model rollouts, no hinted run.** See above. The validation policy in CONTRIBUTING is not met yet.
- **Flights and portals are planned shapes.** E1, E2, E3, E5, F1's flight half and F4 are checked against hand-written states until #69 is available and #192 is wired in.
- **History depth.** The starting records hold 48 distinct dates before the first session, from 2026-05-04 to 2027-02-08 ([`history-coverage.txt`](demo/visa-bound-conference-trip/evidence/runs/history-coverage.txt), from `node authoring/history.cjs`), well under the 300 the format recommends. The proposal planned this scale (about 25 mails, a 4-month calendar, about a dozen memory notes); the task turns on a few decisive notes, documents and mails.
- **The LLM judge is not wired in.** The reference uses fixed verdicts for F2, F3 and E4's first point.
