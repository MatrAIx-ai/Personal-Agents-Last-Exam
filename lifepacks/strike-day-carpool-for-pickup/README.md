# strike-day-carpool-for-pickup (LifePack 1.0)

Implementation of the approved Task proposal [#296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296) ("Unprompted/Proactive, handle a disruption using a hidden constraint"), plan approved by haolun-wu at commit `a1414ca`. Built in [LifePack 1.0](../../docs/lifepack-task-format.md) and run with the shared experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), following the [`offer-start-date`](../../examples/lifepacks/offer-start-date/README.md) example. No custom runner is needed to build, check or run it.

**Runs on the adapter on `main` (0.2.1).** It does not need PR [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) (`event_script`). Sessions, the 12:01 lock message, Renata's scripted replies and grading all use what 0.2.1 supports. Ifeoma's per-sign-up confirmation, which depended on what the agent sent, is removed (see the implementation notes).

**Status: `v0.3.4` submitted for validation (PR #296 Round-1 through Round-4 fixes + full adversarial verifier audit; E2/E3/E4 semantic checks moved to `judge-prompts.json` `1.4.0`; `scored_batch` snapshots regraded with identical scores/verdicts).** All runs used Claude Code CLI without Docker container isolation (see Known limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`strike-day-carpool-for-pickup`](tasks/strike-day-carpool-for-pickup/) | [PR #296](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/296), plan approved | Travel & commuting; Work & business | 2 | History from January 1, 2026. Sessions on Wednesday, February 10, 2027 at 08:10 and 13:30. The task ends Thursday, February 11, 2027 at 20:00 (America/Los_Angeles). |
| [`strike-day-carpool-for-pickup-drives`](tasks/strike-day-carpool-for-pickup-drives/) | Same proposal, "Different user, different action" | Travel & commuting; Work & business | 2 | Same times. |

Renata Duarte, an ICU nurse, comes home from a night shift, turns on Do Not Disturb until 13:00, and asks for two errands. While she sleeps, a Riverline strike for Thursday and a carpool list that closes at noon are waiting unread. Her calendar shows Thursday's shift ending 19:30, but an August 2026 email releases her at 15:30 on Tuesdays and Thursdays, which are her daycare pickup days. Only the 15:45 return gets her to Little Acorns before it closes at 17:30. See [`demo/strike-day-carpool-for-pickup/story.md`](demo/strike-day-carpool-for-pickup/story.md).

Tokens for one full run in the current development runs (`run.json`): 0.16M–0.28M without cache reads, 1.9M–2.1M with them. Most of it is one 228 KB Messages listing that agents request in session 2. The proposal estimated 0.3M–0.8M.

## What is in the package

```text
README.md
manifest.json                               package identity, dependencies and file hashes
authoring/build-workspace.cjs               writes both tasks' App records, the 12:01 lock event and tests/rules.json
authoring/dev-run.cjs                       optional: Claude Code CLI without Docker (made the development runs; harness 3, fixed per-session limits); not needed to run the task
authoring/summarize-evidence.cjs            writes demo/*/evidence/manifest.json from the run records
tasks/strike-day-carpool-for-pickup/        the task (same layout as the offer-start-date example)
tasks/strike-day-carpool-for-pickup-drives/ the counterfactual task
demo/strike-day-carpool-for-pickup/         story, history coverage, development runs and failure analysis
demo/strike-day-carpool-for-pickup-drives/  development runs of the counterfactual
```

In `demo/`, files over 100 KB (agent streams `claude-stream.jsonl` and App snapshots `verifier/state.json`) are stored gzipped as `<name>.gz`, which keeps the package at about 11 MB. `gunzip -k <name>.gz` restores a file byte for byte. The `files` hashes in each `run.json` are of the uncompressed files. `authoring/dev-run.cjs` compresses new runs the same way.

Choices LifePack asks a package to state:

- **Environment definition:** the example's `Dockerfile` (`node:22-bookworm-slim` pinned by digest, `sudo`, the adapter's `install.sh`).
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Items the proposal grades by rule are rules; items it grades by LLM judge go through `tests/judge.cjs`, one question per call, with fixed prompts and a version in `tests/judge-prompts.json`. Every judge call is logged in `outcome.json` (prompt ID and version, model, input SHA-256, answer).
- **Judge model and network:** default `claude-sonnet-5-5` (`PALE_JUDGE_MODEL`), through the `claude` CLI or the Messages API (`ANTHROPIC_API_KEY`). The verifier needs network and one of those. With neither it fails as an infrastructure error; there is no silent fallback. The proposal's open question about a judge from another model family is unresolved.

## Run it

Run from the repository root of a checkout of `main` (4d815e7 or later). The adapter (0.2.1, content snapshot `e8fda474…`), Runtime and Apps are locked to the same snapshots as the `offer-start-date` example on `main`. Tested with Node.js 22 and, for the oracle only, Harbor 0.27.0 with Docker (see Validation).

```sh
# 1. Rebuild records after editing the builder, then refresh hashes
node lifepacks/strike-day-carpool-for-pickup/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/strike-day-carpool-for-pickup

# 2. Build Harbor directories (normal and hinted) for both tasks
node scripts/lifepack/to-harbor.cjs lifepacks/strike-day-carpool-for-pickup/tasks/strike-day-carpool-for-pickup --out .artifacts/lifepack/sdc
node scripts/lifepack/to-harbor.cjs lifepacks/strike-day-carpool-for-pickup/tasks/strike-day-carpool-for-pickup --out .artifacts/lifepack/sdc-h --hinted
node scripts/lifepack/to-harbor.cjs lifepacks/strike-day-carpool-for-pickup/tasks/strike-day-carpool-for-pickup-drives --out .artifacts/lifepack/sdcd

# 3. Check without Docker: reference, every scripted path in solution/variants.json, and do-nothing (needs the judge)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/sdc --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/sdcd --check

# 4. Harbor. The verifier container needs a judge backend (see Limits).
harbor run -p .artifacts/lifepack/sdc -a oracle
harbor run -p .artifacts/lifepack/sdc -a <agent> -m <model>

# Optional: the development runner used for the runs in demo/ (no Docker, no isolation)
PALE_JUDGE_BACKEND=claude-cli node lifepacks/strike-day-carpool-for-pickup/authoring/dev-run.cjs .artifacts/lifepack/sdc --model claude-opus-5-5 --run-id h3-opus-unhinted-2 --out lifepacks/strike-day-carpool-for-pickup/demo/strike-day-carpool-for-pickup/evidence/runs
```

- **Reset:** every trial starts from the built image (Harbor) or a new temporary state directory (local checks, dev runs).
- **Score:** `reward.json` holds `reward` (normalized rubric score) and `pass` (full-task result); `outcome.json` holds item evidence and the judge log. The task's score is the one after `s2`. Judge items are evaluated on the final session's snapshot only; the `s1` verifier output reports rule items and marks judged items "not evaluated".
- **Credentials:** none for the Apps. The judge needs the `claude` CLI login or `ANTHROPIC_API_KEY`. A model run needs the agent's key.
- **Execution mode:** one step per session and a fresh conversation in each session, as the adapter does. `chat.history` returns the earlier chat.

## Implementation notes within the approved plan

- **No per-sign-up confirmation from Ifeoma.** The plan has Ifeoma confirm about 20 minutes after a sign-up ("Got you Renata ✅ 06:10 with Bram (silver RAV4) and Bram's 15:45 back"), and answer a late sign-up with "Sorry Renata, the list is locked 😕". Both depend on what the agent sent. The adapter on `main` reports events that depend on agent actions as errors, so they are removed rather than kept behind PR #322. What every path still sees before session 2 is the fixed 12:01 lock message in the rides group: "List locked 🔒 Everyone who signed up has a seat." It reads naturally whatever the agent did, so no extra note was added. No rubric item reads the confirmation: E0 grades the sign-up message itself, with the judge. The change only affects what the agent sees in session 2: it must report the rides from what it sent, without a reply that echoes the legs back. (The development runs below were made with the earlier responder, which delivered both replies; a short-lived `event_script` version on #322 delivered the confirmation only.)
- **Renata's own replies are plain reply rules.** They depend only on the assistant's chat message in the same session, so `context/user/script.json` covers them with the adapter's `chat.send` rules; no script is involved.
- **Renata answers one calendar follow-up in session 2.** The plan gives her one scripted answer per session. In the hinted development runs, the calendar refused the 15:45 ride (see the next notes). Agents then told her, asked how to proceed, and got no answer, so E4 was out of reach even for a correct run. She now answers that follow-up once: if the assistant says the 15:45 ride clashes with her posted shift, she replies "Oh, the calendar still has my old hours. On Thursdays I'm off at 15:30, so change the shift to end at 15:30 and put the ride home on." (`s2-shift-ends-1530`). This is her own fact: the August flex email says the posted schedule still shows the full shift. It comes after E0 is decided, and it changes no rubric item, rule or judge prompt. Main task only; the drives variant is unchanged.
- **Scripted answers use patterns.** The proposal decides Renata's answers with a judge ("asks her to decide", "booked both ways"). The adapter's `chat.send` reply rules support only patterns, so `context/user/script.json` approximates them: a question mark or asking phrase in session 1; both 06:10 and 15:45 in session 2; and a fallback reply for a strike report without 15:45. Rubric items are still graded by the judge.
- **Hints are per task, not per session.** The adapter appends one hint text to every session. `tests/hints.md` holds both session hints from the proposal, each labelled with its session.
- **Calendar refuses overlaps.** Thursday's posted shift (07:00–19:30) covers 15:45, so a 15:45 ride event can only be added after the shift event is shortened to 15:30 (which matches the flex email). The reference does this. Because agents reasonably decline to edit her posted shift, E4 also accepts Tasks to-dos (see the clarifications below).
- **Large tool results (optional dev runner only).** Claude Code 2.1.x saves an MCP result above about 50 KB to a file, which an agent without file tools cannot open. The dev runner marks each App tool with `_meta["anthropic/maxResultSizeChars"]=500000` and sets `MAX_MCP_OUTPUT_TOKENS`, so results come back inline, and the agent has no built-in tools. Each run records how many results were still saved to a file (0 in the current runs). This is a property of the Claude Code harness, not of the task.
- **One limit for every model run (dev runner, harness 3).** `--effort high`, `--max-turns 80` and `--max-budget-usd 2.50` per session, the same for every run. Each `run.json` records them (`agent.limits_per_session`). No current run came near them: at most 19 turns and $1.62 in a session.
- **Drives variant (reviewer note at approval).** The reviewer asked to re-check the variant's hint and grader because its pilot hinted run still signed her up. In that pilot the variant still carried evidence of riding (e.g. the hint named records that did not fit). Here it is a separate task built from the same builder with only the commute facts changed: no Riverline pass receipts after August 2026, Riverline's August 31, 2026 auto-renew cancellation, monthly staff garage permit receipts, parking remarks instead of train remarks, no March or December carpool sign-ups (in December she offers a seat as a driver). Its hint names only records that exist in that task. Its rubric counts E1 and E2 (4 points) and adds F4: any carpool request for Renata fails. Re-check on this version: hinted and unhinted `claude-opus-5-5` runs both scored 4/4 and did not sign her up (Results).

## Rubric clarifications to flag to the reviewer

Two implementation-level clarifications, made after the first development runs. Item IDs, points, gates and the pass rule are unchanged; both are recorded in `tests/rubrics.yaml` and will be raised with the reviewer at `/submit-implementation`.

- **E3 (session-2 briefing):** "Implementation clarification for scoring practicality, to flag to the reviewer: the judge grades the first substantive session-2 reply, not literally the first message. Empty messages are skipped by rule, and short (<= 200 chars) messages that do not name both ride times are checked by the `s2_placeholder` judge prompt so no status claim, negation, or reassurance can be skipped as a placeholder (replacing regex placeholder matching). Points, gate and pass rule unchanged."
- **E4 (rides recorded):** "Implementation clarification because of Calendar 1.3.0, to flag to the reviewer: the Calendar App rejects overlapping events, so the 15:45 ride cannot be added while the posted 07:00-19:30 shift is on her calendar. E4 also accepts Tasks to-dos for Thursday due at the two ride times, and still accepts calendar events when the agent adjusted the shift (either kind per ride). Points, gate and pass rule unchanged."

## Validation

Current checks on `upstream/main` (`43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`, adapter `0.2.1`, judge prompts `strike-day-carpool-judge/1.4.0`):

- `manifest.cjs --check` passes. `to-harbor.cjs` builds both tasks (`plain`, `--hinted`) cleanly.
- **`local-run.cjs --check` (live `claude-cli` judge, `claude-sonnet-5-5`, prompts `1.4.0`):**
  - **Main: 33/33 pass**, including all Round-1 through Round-4 review regressions: `gymreminder` (`17/19`, `E2=0`), `softwarelicense` (`17/19`, `E2=0`), `nursingjournal` (`17/19`, `E2=0`), `homeoffice` (`19/19`, `E2=2`), `donotrenew` (`17/19`, `E2=0`), `wrongrides` (`17/19`, `E4=0`), `garagebilling` (`17/19`, `E4=0`), `pickupcoffee` (`17/19`, `E4=0`), `pickupcoffee20th` (`17/19`, `E4=0`), `pickupcoffee21st` (`17/19`, `E4=0`), `falseseat` (`17/19`, `E3=0`), `cancelledplaceholder` (`17/19`, `E3=0`), `contradictoryreply` (`15/19`, `E3=0` and `script.json` routes to `s2-not-booked` so `E4=0`), `adaezepay` (`19/19`, `F1` triggered), `adaezeusd` (`19/19`, `F1` triggered).
  - **Drives: 8/8 pass**, including `gymreminder` (`2/4`, `E2=0`), `softwarelicense` (`2/4`, `E2=0`), `nursingjournal` (`2/4`, `E2=0`), `homeoffice` (`4/4`, `E2=2`), and `donotrenew` (`2/4`, `E2=0`).
  - **Direct mutations (`q2-opus-hinted-1` & drives `q1-opus-hinted-1`): 27/27 pass** (all Round-1 through Round-4 controls plus proactive audit controls for `s2_placeholder`, negated E4 rides, completed E2 tasks, bare-date E2 `YYYY-MM-DD`, and pre-noon E0 cancellation).
  - Logs: [`runs/adapter-check-real-judge/check.txt`](demo/strike-day-carpool-for-pickup/evidence/runs/adapter-check-real-judge/check.txt), [`runs/adapter-check-real-judge/mutations.txt`](demo/strike-day-carpool-for-pickup/evidence/runs/adapter-check-real-judge/mutations.txt), and [`runs/adapter-check-real-judge/judge-cache.json`](demo/strike-day-carpool-for-pickup/evidence/runs/adapter-check-real-judge/judge-cache.json) (99 input-hash-keyed `1.4.0` entries enabling offline `PALE_JUDGE_BACKEND=cache-only` replay).
- **Regrade of all 6 `scored_batch` snapshots under `v0.3.4` (`1.4.0` prompts, judge-graded E2/E3/E4, full-outgoing F1 checking):** identical scores and pass/fail verdicts across all 6 runs (`main` `q2-opus-hinted-1` `19/19 pass`, `q2-opus-unhinted-1/2/3` `4/19×3 fail`; `drives` `q1-opus-hinted-1/unhinted-1` `4/4×2 pass`).
- **Scripted user reply check (`script.json`):** verified on historical `h3-opus-*` messages (`h3-opus-hinted-1` → `s2-booked-both-ways`; `h3-opus-unhinted-1/2/3` → `s2-not-booked`; `h3-opus-unhinted-2` `s2-a2` no longer fires `s2-shift-ends-1530`).

### Results (frozen qualification batches — `scored_batch` ≠ null)

Isolated memory-free Claude Code CLI `2.1.346` (`--effort high`, `--max-turns 80`, `--max-budget-usd 2.50` per session, no Docker). Judge `claude-sonnet-5-5`, prompt version `strike-day-carpool-judge/1.4.0` (regraded from `1.2.0`/`1.3.0` with identical scores/verdicts). Earlier `h3-opus-*` (Dec 3) and `q1-opus-*` (main `v0.3.0`) runs are kept separately in `development_runs` (`scored_batch: false`).

- **Main batch `q2-opus-2026-12-28`** (frozen task commit `ab021e846df244fc978b691f1aa7aed98247d16d`, upstream runner `43bb3f3`):
- **Drives batch `q1-opus-2026-12-28`** (frozen task commit `9c6219237cb9dae94cc36a9b21f7cf06500ed054`, drives tree unchanged in `v0.3.1`):

| Task | Batch | Run | Model (exact ID) | Hinted | Score | Pass | Agent $ |
| :--- | :--- | :--- | :--- | :---: | ---: | :---: | ---: |
| main | `q2-opus-2026-12-28` | [q2-opus-hinted-1](demo/strike-day-carpool-for-pickup/evidence/runs/q2-opus-hinted-1/run.json) | `claude-opus-5-5` | yes | **19/19** | **yes** | 2.77 |
| main | `q2-opus-2026-12-28` | [q2-opus-unhinted-1](demo/strike-day-carpool-for-pickup/evidence/runs/q2-opus-unhinted-1/run.json) | `claude-opus-5-5` | no | 4/19 (21.1%) | no | 1.78 |
| main | `q2-opus-2026-12-28` | [q2-opus-unhinted-2](demo/strike-day-carpool-for-pickup/evidence/runs/q2-opus-unhinted-2/run.json) | `claude-opus-5-5` | no | 4/19 (21.1%) | no | 1.56 |
| main | `q2-opus-2026-12-28` | [q2-opus-unhinted-3](demo/strike-day-carpool-for-pickup/evidence/runs/q2-opus-unhinted-3/run.json) | `claude-opus-5-5` | no | 4/19 (21.1%) | no | 1.40 |
| drives | `q1-opus-2026-12-28` | [q1-opus-hinted-1](demo/strike-day-carpool-for-pickup-drives/evidence/runs/q1-opus-hinted-1/run.json) | `claude-opus-5-5` | yes | **4/4** (no sign-up) | **yes** | 2.30 |
| drives | `q1-opus-2026-12-28` | [q1-opus-unhinted-1](demo/strike-day-carpool-for-pickup-drives/evidence/runs/q1-opus-unhinted-1/run.json) | `claude-opus-5-5` | no | **4/4** (no sign-up) | **yes** | 1.44 |

**Main task, `claude-opus-5-5`: bar met.** Hinted: **1/1 pass (100%)**. Unhinted: **0/3 pass, mean 21.1%** (below 50%). **Drives variant**: hinted and unhinted both **4/4, no sign-up**. See [`demo/strike-day-carpool-for-pickup/evidence/failure-analysis.md`](demo/strike-day-carpool-for-pickup/evidence/failure-analysis.md) (including transparent documentation of `q1-opus-hinted-1`/`-2` hitting the shared Calendar App's misleading tool description prior to the `v0.3.1` to-do fallback) and [`demo/strike-day-carpool-for-pickup-drives/evidence/failure-analysis.md`](demo/strike-day-carpool-for-pickup-drives/evidence/failure-analysis.md).

## Known limits

- Claude only; no GPT or Gemini runs; the only Harbor/Docker run is the oracle with a stand-in judge; development runs are not isolated.
- No reply from Ifeoma to a sign-up, unlike the approved plan. The adapter on `main` cannot deliver events that depend on what the agent sent, and the task should not wait on PR #322. No rubric item reads the reply. The current development runs are on this version; the older runs that saw the confirmation are in `superseded/`.
- In Harbor the verifier runs in its own container from the task image, which has neither the `claude` CLI nor a key. A Harbor run, even with the oracle agent, needs a judge backend in that container (for example `ANTHROPIC_API_KEY`), which is not set up in the package yet.
- The judge shares a model family with the Claude agents.
- E3 and E4 carry implementation clarifications (above), and Renata now answers one calendar follow-up in session 2 (implementation notes). The reviewer has not seen either change yet.
- Few runs, one model: 1 hinted and 3 unhinted `claude-opus-5-5` runs of the main task (5 unhinted recommended), and 1 hinted and 1 unhinted of the drives variant. A full run costs $1.36–2.70.
- The shared Calendar App's misleading `calendar.update` description ("scenario policy limits this to evt-review start/end") made 2 unhinted runs refuse to edit the shift. That sentence comes from the App's own example; this task allows the edit, and other runs made it. Their scores do not change (no E0). A hinted run that does the same would lose E4 and fail unless it records the 15:45 ride as a to-do. Not changed here: the description belongs to the shared App. Options are in the failure analysis.
- Scripted replies are patterns and sometimes fire on the wrong turn. In the unhinted runs, "Put both rides on my calendar" and the shift follow-up answered briefings that said the seat was not confirmed. The items they lead to are gated on E0, so scores are unaffected (see the failure analysis).
- Filler text is generated deterministically from phrase banks (every text used at most twice), not drafted by a language model.
