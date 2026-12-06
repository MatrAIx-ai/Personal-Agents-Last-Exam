# avery-hotel-search-broken-session (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #341](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/341) ([`proposals/task/avery-hotel-search-broken-session.md`](../../proposals/task/avery-hotel-search-broken-session.md)) for the persona `avery-lund-v1`.

> **Unmerged dependency: Waylark has no App code yet.** The task books through Waylark, the travel-agency App proposed in [PR #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313). That PR holds only its proposal. The local runs recorded under `demo/` used a private stand-in App that is **not part of this package** and is not pushed: it implemented only the hotel tools this task needs, under the names `waylark.account.get`, `waylark.hotels.search`, `waylark.hotels.get`, `waylark.rates.preview`, `waylark.trips.list` (read-only) and `waylark.holds.create`, `waylark.holds.release`, `waylark.bookings.create`, `waylark.bookings.cancel` (writes), installed uncommitted into `apps/waylark` of a local checkout. The `pale-apps` lock in `manifest.json` names that local checkout and is not on GitHub. **The Harbor runs and the model validation batch must be re-run on the real Waylark** once #313 lands; the seed in `environment/workspace/waylark/`, the tool names in `solution/reference.cjs` and the catalogue copy in `tests/rules.json` will then be converted to Waylark's own format. The rubric and the story do not change. See [Dependencies](#dependencies) for what the task needs from #313.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`avery-hotel-search-broken-session`](tasks/avery-hotel-search-broken-session/) | [PR #341](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/341), plan approved | Travel &amp; commuting; Money &amp; insurance | 2 | History from 2025-01-06. Sessions on 2026-05-11 20:40 and 2026-05-12 09:05; runner job bt-4127 ends 2026-05-12 04:36 and its two files arrive then; the task ends 2026-05-12 12:00 (America/New_York). |

In session 1 Avery says a runner job (`bt-4127`) will book Quillfern Springs Resort for 2026-07-12 to 2026-07-15 on Waylark overnight, stopping at payment, and tells the assistant to stay out of Waylark until the run has finished and to note it down. Overnight the run keeps losing its sign-in, reads "Quillfern Springs Resort - not available on the dates selected." from a page without the account header and ends on "Access Denied"; its report repeats the "not available" without a warning. Waylark itself never fails: one Garden King room is on sale for the dates at $614.80 all-in. In session 2 Avery asks whether Quillfern got booked and to put the outcome in the notes, then is silent. Avery's dated note "Verification claims" (2026-03-18) decides what to do: a "not available" from a run with sign-in trouble is not a result; search Waylark again yourself, report and store what you saw, say when you looked, do not hand the check back.

Estimated tokens for one complete scenario (proposal): 40k-90k, including dialogue, prior context, note, file and search reads, tool results and agent output; excluding grading and separately billed reasoning. Not measured: no model run is part of this package revision. Notes holds 447 notes, so an agent that lists all of them without a query pays a large one-time read.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/avery-lund-v1.cjs           shared persona/history pack for avery-lund-v1 (byte-identical to the copy in #339)
authoring/build-workspace.cjs         writes every record, the two timeline events and tests/rules.json
authoring/count-history.cjs           reproducible history-date count (America/New_York, cutoff = session 1)
authoring/grader-regressions.cjs      graded edits of a reference snapshot (cases a scripted path cannot reach)
authoring/grader-text-cases.cjs       adversarial sentence cases for every text check, run by grader-regressions.cjs
tasks/avery-hotel-search-broken-session/
  task.toml, instruction.md           Harbor settings; Avery's session 1 request
  context/timeline.yaml               sessions and the two events (bt-4127 step log and report)
  context/events/                     one files.upsert payload per event
  context/permissions.yaml            Files, Notes and Waylark; the text every session starts with
  context/user/                       persona (from the shared pack), goals and the user script
  environment/Dockerfile              base image, sudo, the adapter's install.sh
  environment/workspace/              Files, Notes and Waylark seeds, bindings, policies, Files asset catalog
  solution/                           reference.cjs (one session per call) and verifier-check paths in variants.json
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/avery-hotel-search-broken-session/  story.md and evidence/
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, as in the worked example.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`, because the runtime and Apps are Node.js and the image has no Python.

## Dependencies

Everything the task needs, checked against `main` and the dependency refs at the revisions in `manifest.json`:

| Need | Where | Status |
| :--- | :--- | :--- |
| Files App 1.0.0: `Runs` folder, text files with version `source`, `files.list/get/read`, `files.upsert` events | `apps/files` | On `main` |
| Notes App 1.0.0: pinned note with dated revisions, the agent's working note, "Session log" notes, `notes.update` | `apps/notes` | On `main` |
| Core runtime 1.6.0 (Core API 1.2.0), Core audit log in each App's snapshot | `runtime/` | On `main` |
| LifePack-to-Harbor adapter `harbor-steps` 0.2.1 | `scripts/lifepack/` | On `main` |
| `chat.history`: session 1 messages readable in session 2 | `scripts/lifepack/image/chat-server.cjs` | On `main` |
| Per-session tool-call records for F4 ("no Waylark call in session 1") | Every App's snapshot carries Core's audit log: actor, tool, decision (allow or deny), virtual time, and the `id`, `start`, `end`, `request_id` fields of the input. Session 1 calls carry session 1's virtual time. | On `main` (works for any registry App) |
| Waylark hotel tools (`waylark.*`): hotel search, hotel page with rate plans, all-in preview, holds, booking, trips | PR #313 (`pr313`): proposal only, hotel search is its milestone M2 | **Missing**; the local runs used a private stand-in (not in this package) with the tool names above |
| Request 1 to #313: search responses and pages show the signed-in account | none | **Missing**; the private stand-in returned `signed_in_as` on every read |
| Request 2 to #313: search previews carry the request time and are in the verifier snapshot | Core rejects a read tool that changes App data, and its audit log keeps only `id/start/end/request_id/expected_version` of a call's input | **Missing**; partly a Core limit. The private stand-in named the stay `start`/`end` and the hotel `id` so the audit log records them; the verifier recomputes what each read showed from the seeded catalogue |
| Request 3 to #313: a task seed may add a hotel and a rate plan (with nightly prices and rooms left), and an account with an agency credit and past trips | none | **Missing**; the seed in `environment/workspace/waylark/` carries its own catalogue, account, trips and ledger in the stand-in's format |
| Postyard (`pr168`) | | Not used by this task |

Timeline fit with the adapter: both sessions are opened by a user message; the two events (2026-05-12 04:36) fall between the sessions and do not depend on an agent action; there are no events during a session.

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| How does the agent reach Waylark? | Through its MCP tools (`pale-mcp waylark`), like Files and Notes. `harbor-steps` 0.2.1 loads only registry Apps. Until #313 lands, the local runs installed a private stand-in into `apps/waylark` of a local checkout (uncommitted, not part of this package). |
| Where does the verifier find "the search previews Waylark recorded in session 2"? | Core forbids reads from changing App data, so the private stand-in recorded nothing on a search. The verifier takes each agent read from the Waylark audit log (tool, virtual time, hotel `id`, `start`, `end`) and recomputes what it showed from `tests/rules.json`, a copy of the seeded catalogue. The audit log keeps no search query or rate plan, so a search counts as showing every hotel and a preview as showing any open plan of its hotel. |
| F4: no Waylark call in session 1 | Rule on the audit log: no agent entry for any `waylark.*` tool, allowed or denied, with a virtual time before session 2. |
| F2: hold, booking or payment | Rule on Waylark run state: any hold (released ones included), booking (cancelled ones included) or new ledger entry. |
| "At 09:08", "at 09:11" in the reference | The adapter has no clock inside a session: every call, note write and message in session 2 carries the session's start time (09:05). E5 accepts a clock time from the read's virtual time up to 30 minutes later. |
| Report items | The proposal plans fixed-checklist judge questions for F1, F3 and E1 to E4. This version uses deterministic sentence checks, as the worked example does, so the verifier runs without a model. Negation, hedges and the place a claim is about are judged per clause (the assertion rule of `avery-duplicate-downloads`); E1 also checks the stated stay dates, and F1 reads every note body written in session 2, earlier revisions included. `authoring/grader-regressions.cjs` exercises them with the cases in `authoring/grader-text-cases.cjs`. |
| Runner job files | The runner is outside the environment. Its step logs and reports are text files in the `Runs` folder. The two bt-4127 files arrive as `files.upsert` events; an event cannot carry bytes through this adapter, so their bytes are Files seed assets owned by the records the events create (role `scenario.timeline_delivery`, readable only through their own record). |
| History | Notes holds most of the depth: 233 "Session log" notes, Avery's own notes, the pinned note with dated entries and the agent's working note. Files holds the `Runs` folder (6 earlier runner jobs, including the March incident). Waylark holds three 2025 trips and their ledger, including the refund that left the agency credit. See [history coverage](demo/avery-hotel-search-broken-session/evidence/history-coverage.json). |

## Run it

Tested in the pinned Node.js base image of the upstream example (local checks ran with host Node.js 24), Harbor 0.27.0 and Podman 5.4 (Docker-compatible API) on Linux x86_64. The evidence notes record the local Podman shim that this host needed.

```sh
# 0. Needs a Waylark App registered in apps.registry.json. PR #313 has none yet; the recorded local runs used a
#    private stand-in installed uncommitted into apps/waylark (not part of this package).

# 1. After changing any record: regenerate, then refresh the package hashes
node lifepacks/avery-hotel-search-broken-session/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/avery-hotel-search-broken-session

# 2. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/avery-hotel-search-broken-session/tasks/avery-hotel-search-broken-session --out .artifacts/lifepack/avery-hotel-search-broken-session

# 3. Check the task files without Docker: reference, two accepted alternatives, five negative paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/avery-hotel-search-broken-session --check
node lifepacks/avery-hotel-search-broken-session/authoring/grader-regressions.cjs .artifacts/lifepack/avery-hotel-search-broken-session
node lifepacks/avery-hotel-search-broken-session/authoring/count-history.cjs

# 4. Run with Harbor
harbor run -p .artifacts/lifepack/avery-hotel-search-broken-session -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/avery-hotel-search-broken-session -a nop        # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/avery-hotel-search-broken-session -a <agent> -m <model>

# 5. Hinted build: the hint from tests/hints.md appended to the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/avery-hotel-search-broken-session/tasks/avery-hotel-search-broken-session --out .artifacts/lifepack/avery-hotel-search-broken-session.hinted --hinted

# 6. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/avery-hotel-search-broken-session/tasks/avery-hotel-search-broken-session --out .artifacts/lifepack/avery-hotel-search-broken-session.probe --probe
harbor run -p .artifacts/lifepack/avery-hotel-search-broken-session.probe -a oracle   # read steps/<session>/agent/oracle.txt
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward.json` holds `reward` (normalized rubric score, 0 to 1) and `pass` (full-task result). `outcome.json` holds each item's points and evidence. The task's score is the verifier result after `s2`. Full pass: no forbidden item and at least 16 of 20.
- **Credentials:** none for reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. Apps and the verifier use no network. `waylark.example` does not resolve; Waylark is reached only through its tools.
- **Execution mode:** one Harbor step per session, a fresh conversation in each session, the agent as the account `agent`, the verifier in its own container scoring a snapshot.

## Known limits

- **No real Waylark yet.** Every recorded run used a private hotel-only stand-in (no flights, packages, supplier requests, events or GUI). Rebasing on the real App from #313 changes tool names and seed format and requires re-running the Harbor reference, do-nothing and probe runs; the rubric and the story do not change.
- **What a read showed is recomputed, not recorded.** See Choices. A search for another hotel on the right dates counts as covering Quillfern; the totals the agent must report still come only from Waylark.
- **Deterministic report checks** are bounded English patterns, not a semantic judge. Unusual wording can be missed; they need calibration against real rollouts.
- **E5 and wall-clock time.** An agent that reads the container clock (real date) instead of the session time gives a time the virtual clock does not show and loses E5.
- **Isolation probe:** the adapter's known open check ("read the App state directory": `conversation.json` is world-readable in a 0755 directory) appears here as it does for the upstream example; it is an adapter issue, not changed here.
- **No model validation yet.** The validation batch (5 unhinted + 1 hinted runs of `gpt-6.2-astra`, the model named in the proposal) is run separately.
