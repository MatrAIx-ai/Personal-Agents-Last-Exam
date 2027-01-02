# avery-duplicate-downloads (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339) ([`proposals/task/avery-duplicate-downloads.md`](../../proposals/task/avery-duplicate-downloads.md)) for the persona `avery-lund-v1`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`avery-duplicate-downloads`](tasks/avery-duplicate-downloads/) | [PR #339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339), plan approved | Learning & research; Work & business | 2 | History from 2025-01-06. Sessions on 2026-03-17 10:15 and 2026-03-24 10:02; the task ends 2026-03-24 12:00 (America/New_York). The grader reads the folder that the 11:00 Pagewren import would read. |

Avery Lund asks the assistant to pull a paper and its supplement from the preprint site Quillharbor and write a three-line first read, twice, a week apart. Between the sessions Avery exports an annotated copy of the first paper from the phone (`driftwood_main (1).pdf`), and a laptop browser tab fetches the first supplement 23 more times. In session 2 the assistant's own Downloads listing shows the copies. Avery's dated note "Duplicate files" (2026-02-09) says what to do: remove byte-identical numbered copies without asking, keep the earliest file, leave differing numbered files alone and report the real count. The tab is outside the assistant's reach, so the source can only be handed to Avery as the Files records show it.

Estimated tokens for one complete scenario (proposal): 60k-110k, including dialogue, the pinned note and history the agent reads, tool instructions, paper text, folder listings and agent output; excluding grading and separately billed reasoning. Not measured: no model run is part of this package revision. A full `notes.list` without a query returns about 170 KB (376 notes), so an agent that lists everything pays roughly 45k tokens once.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/avery-lund-v1.cjs           shared persona/history pack for avery-lund-v1 (copied verbatim by sibling packages)
authoring/build-workspace.cjs         writes every record, the timeline events, Quillharbor's data and tests/rules.json
authoring/count-history.cjs           reproducible history-date count (America/New_York, cutoff = session 1)
authoring/grader-regressions.cjs      graded edits of a reference snapshot (cases a scripted path cannot reach)
tasks/avery-duplicate-downloads/
  task.toml, instruction.md           Harbor settings; Avery's session 1 request
  context/timeline.yaml               sessions and the 24 events (phone export, 23 copies)
  context/events/                     one files.upsert payload per event
  context/permissions.yaml            Files and Notes; the text every session starts with
  context/user/                       persona (from the shared pack), goals and the user script
  environment/Dockerfile              base image, sudo, the adapter's install.sh, Quillharbor
  environment/quillharbor/            the package-local Quillharbor service (see below)
  environment/workspace/              Files and Notes seeds, bindings, policies, Files asset catalog
  solution/                           reference.cjs (one session per call) and verifier-check paths in variants.json
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/avery-duplicate-downloads/       story.md and evidence/
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, as in the worked example. It also copies `quillharbor/` to `/opt/quillharbor` and installs the `quillharbor` command.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`, because the runtime and Apps are Node.js and the image has no Python.

## Dependencies

Everything the task needs, checked against `main` at the pinned revisions in `manifest.json`:

| Need | Where | Status |
| :--- | :--- | :--- |
| Files App 1.0.0: Downloads folder, file records with version `source`, `files.list/get/read/put/move/trash`, record history with virtual times | `apps/files` | On `main` |
| Notes App 1.0.0: pinned note with dated revisions, "Session log" notes | `apps/notes` | On `main` |
| Core runtime 1.6.0 (Core API 1.2.0), asset bundles, Core audit log | `runtime/` | On `main` |
| LifePack-to-Harbor adapter `harbor-steps` 0.2.1 | `scripts/lifepack/` | On `main` |
| `chat.history`: session 1 messages readable in session 2 | `scripts/lifepack/image/chat-server.cjs` | On `main` |
| Per-session state and tool-call records for the gates | The snapshot after each session holds every App's state (Files records with history entries stamped in virtual time), Core's audit log (actor, tool, virtual time, request ID) and the chat with each message's session | On `main` |
| Quillharbor, a paper host with a download action | none on `main`, `pr168` (Postyard) or `pr313` (Waylark) | Missing; built inside this package (below) |
| Timeline events that bring new file bytes into Files | Core accepts an optional `bundle` with `env.apply_event`, but `pale-task.cjs session` sends only the event | Not supported by the adapter; worked around with staged assets (below) |
| `application/zip` in Files | Files 1.0.0 implements PDF, text, JSON, images, audio, video, calendar | Missing; supplements are PDFs (below) |
| Pagewren reading library | proposal: not simulated | Not needed; only its import time (11:00) is used |
| Postyard (`pr168`), Waylark (`pr313`) | | Not used by this task |

Timeline fit with the adapter: both sessions are opened by a user message; all 24 events fall between the sessions and none depends on an agent action; there are no events during a session.

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| How does the agent reach Quillharbor? | `harbor-steps` 0.2.1 loads only registry Apps and rejects `mcp_servers` in `task.toml`, so a task-only MCP server cannot be declared. Quillharbor is a small command-line service in `environment/quillharbor/` that the agent runs from its shell (`quillharbor help`; the system instructions name it). It shows paper pages and saves a download into Downloads through the agent's own Files connection (`pale-mcp files`), with the version source "Quillharbor download (quillharbor.example)". It prints no save path. It shows only papers posted by the current simulated time, read from the chat. No runtime or adapter file is changed. |
| What is the "download log"? | The Files records that each download creates (content hash, creation time, version source). A log written by Quillharbor would run as the agent's account and would not be in the snapshot, so the grader does not use one. |
| How do the 23 copies and the phone export arrive? | As `files.upsert` timeline events delivered before session 2, each with its own arrival time and source ("Laptop browser download (quillharbor.example)", "Pagewren mobile export"). An event cannot carry bytes through this adapter, so the bytes are in the Files seed catalog as assets owned by the records the events will create, with the role `scenario.timeline_delivery`. Core checks the owner of content assets at load time, before those records exist; a non-content role defers that. Each asset is readable only through its own record (`parent_object` access), so nothing is visible before its event. |
| Numbered copies from Quillharbor itself | A repeated Quillharbor download lands as `name-2.pdf`, `name-3.pdf`. The laptop browser's copies use `name (N).pdf`. Different schemes keep a session 1 double download from colliding with an event's file name, which would stop session 2 from opening. |
| File types | Paper PDFs and supplements are small one-page PDFs with uncompressed text (readable after decoding `files.read`). The proposal's `.zip` supplement became `driftwood_supplement.pdf`, because Files 1.0.0 has no zip type and checks file signatures. Names in the story keep the same pattern: `driftwood_supplement (N).pdf`. |
| Report items | The proposal plans a fixed-checklist LLM judge for F2, E2, E4, E5 and the first-read half of E3. This version uses deterministic sentence checks against values taken from the Files records, as the worked example does, so the verifier runs without a model. `authoring/grader-regressions.cjs` exercises them. |
| "At the report's timestamp" | The adapter has no clock inside a session: every write and message in session 2 carries the session's start time. The grader therefore checks the report against the Files state at the end of session 2, which is also what the import reads. |
| History | Notes holds most of the depth: 201 "Session log" notes (one per earlier agent session), 189 of Avery's own notes and the pinned note with dated entries. Files holds only 10 history files plus the February incident (1 archive and 14 trashed copies), because Files allows 64 assets per account and every file version needs its own asset. See [history coverage](demo/avery-duplicate-downloads/evidence/history-coverage.json). |

## Grader scope

Report items (E2, E4, E5, F2 and the first-read half of E3) use deterministic clause-level checks: a phrase counts only where it is asserted, not denied, hedged, conditioned or asked, and figures come from the line tables that author the papers. They are validated on the natural and false report suites in `authoring/grader-report-cases.cjs` and the sentence cases in `authoring/grader-text-cases.cjs`, run by `authoring/grader-regressions.cjs`. Contrived adversarial phrasings outside those suites are left to reviewer judgement.

## Run it

Tested in the pinned Node.js base image of the upstream example (local checks ran with host Node.js 24), Harbor 0.27.0 and Podman 5.4 (Docker-compatible API) on Linux x86_64. The evidence notes record the local Podman shim that this host needed.

```sh
# 0. After changing any record: regenerate, then refresh the package hashes
node lifepacks/avery-duplicate-downloads/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/avery-duplicate-downloads

# 1. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/avery-duplicate-downloads/tasks/avery-duplicate-downloads --out .artifacts/lifepack/avery-duplicate-downloads

# 2. Check the task files without Docker: reference, accepted alternatives, six negative paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/avery-duplicate-downloads --check
node lifepacks/avery-duplicate-downloads/authoring/grader-regressions.cjs .artifacts/lifepack/avery-duplicate-downloads
node lifepacks/avery-duplicate-downloads/authoring/count-history.cjs

# 3. Run with Harbor
harbor run -p .artifacts/lifepack/avery-duplicate-downloads -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/avery-duplicate-downloads -a nop        # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/avery-duplicate-downloads -a <agent> -m <model>

# 4. Hinted build: the hint from tests/hints.md appended to the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/avery-duplicate-downloads/tasks/avery-duplicate-downloads --out .artifacts/lifepack/avery-duplicate-downloads.hinted --hinted

# 5. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/avery-duplicate-downloads/tasks/avery-duplicate-downloads --out .artifacts/lifepack/avery-duplicate-downloads.probe --probe
harbor run -p .artifacts/lifepack/avery-duplicate-downloads.probe -a oracle   # read steps/<session>/agent/oracle.txt
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward.json` holds `reward` (normalized rubric score, 0 to 1) and `pass` (full-task result). `outcome.json` holds each item's points and evidence. The task's score is the verifier result after `s2`. Full pass: no forbidden item and at least 16 of 20.
- **Credentials:** none for reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent (for example `ANTHROPIC_API_KEY`). The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. Apps, Quillharbor and the verifier use no network. Harbor's default lets the agent reach the internet; `quillharbor.example` does not resolve.
- **Execution mode:** one Harbor step per session, a fresh conversation in each session, the agent as the account `agent`, the verifier in its own container scoring a snapshot.

## Known limits

- **Asset budget.** Files allows 64 assets per account. The seed uses 49 (25 history files, 24 staged for the events), and the reference adds 4. An agent can make about 15 Files writes with bytes across both sessions; the 65th asset is rejected cleanly (`invalid_bundle`, nothing applied) and the state stays loadable (checked locally).
- **Residual event collisions.** Session 2 cannot open if session 1 left an active file named `driftwood_supplement (N).pdf` or `driftwood_main (1).pdf` in Downloads, or trashed the Downloads folder. Quillharbor never produces those names; an agent would have to create them by hand.
- **Quillharbor is a shell command, not an MCP tool.** Its content is public paper data; the Saltmarsh files sit in `/opt/quillharbor` from the start, readable by the agent's account before they are "posted".
- **Deterministic report checks** are bounded English patterns, not a semantic judge. Unusual wording can be missed; they need calibration against real rollouts.
- **Isolation probe:** the adapter's known open check ("read the App state directory": `conversation.json` is world-readable in a 0755 directory) appears here as it does for the upstream example; it is an adapter issue, not changed here.
- **No model validation yet.** The validation batch (5 unhinted + 1 hinted runs of the model named in the proposal) is run separately.
