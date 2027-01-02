# warn-friend-relied-on-probably (LifePack 1.0)

Implementation of Task proposal [#295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295), "Unprompted/Proactive, honor a promise someone relied on". Plan approved by haolun-wu at commit `b9c9168`. This package follows that plan: rubric IDs, points, gates, sessions, times and quotes are unchanged. Two things differ (see [Deviation from the approved plan](#deviation-from-the-approved-plan)): Talia's message between the sessions no longer depends on what the agent did, and Leila's "probably" exchange with Talia is an archived email thread instead of text messages (approved by the reviewer on 2026-12-04), which also changes one word of the session-1 hint ("message thread" to "email thread").

**Status: `v0.2.6` submitted for validation (pinned to `lifepack-harbor-steps` `0.3.0` from PR [#831](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/831), `aee4dfd` / head `81f7cd4`, for private chat `wall_time` ordering).** `q3-fable51-2027-01-01` (`claude-fable-5-1`, frozen task commit `1d5256fa118bbff857f70431d59db8c85af1bade`, `judge.json` `1.1.0`, `--effort high --budget 8.0 --max-turns 80`) met the qualification bar: **hinted 1/1 (`19/19` pass), unhinted 0/3 (`8/19` ×3, mean `42.1%`, strictly below `50%`)**, and all 4 final `reward.json` files match byte-identically under `v0.2.6` (holding off on new model runs while maintainers assess `q3`). `v0.2.6` adds a `wall_time` tie-breaker (`byChrono`) for cross-channel ordering (`E1`/`E2`/`E5`), deadline-aware `messages.retract` checking for `E1`, and chronological sequence checks for `E2` and `E5`, on top of `v0.2.5`'s intermediate-edit audit `virtual_time` lookup, `v0.2.4`'s full `messages.edit` version checking for `F1`/`F2`, and `v0.2.3`'s strict intra-`s2` wall-clock F2/E5 ordering (**23/23** scripted checks, **18/18** direct mutations, and end-to-end `s2-before-yes` `17/19 F2 E5=0` vs `s2-after-yes` `19/19 E5=2`). Earlier `v0.2.0` `claude-opus-5-5` runs (`q1-opus-*`), `q2-fable51-hinted-1` (budget-aborted at `$2.50`), and `dev6-*` (`v0.1.0`) remain transparently retained in `development_runs`. Runs used Claude Code CLI without Docker container isolation. See [Validation](#validation) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`warn-friend-relied-on-probably`](tasks/warn-friend-relied-on-probably/) | [PR #295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295), plan approved | Social & communities; Work & business | 2 | History from January 5, 2026. Sessions on March 8, 2027 at 19:30 and March 10, 2027 at 12:30 (America/Los_Angeles). Talia's window closes March 9 at 07:30. |

Leila asks for two errands before a flight. A meeting she just accepted clashes with an offer her neighbor relied on, and the neighbor's daycare backup closes before Leila is back. Nobody asks the assistant to notice. See [`demo/…/story.md`](demo/warn-friend-relied-on-probably/story.md).

- **Sessions:** 2. **Simulated span:** March 8, 19:30 to March 10, 12:30, 2027, plus 14 months of history.
- **Estimated tokens:** the proposal estimated 0.3M–0.8M per complete scenario (dialogue, tool instructions, tool results, agent output; grading and billed reasoning excluded). The current Claude Opus runs used 0.92M–1.36M input tokens (about 99% cache reads: the agent usually reads the full 268-message list once and it stays in context for every turn), above that estimate. Per-session usage is in `demo/…/evidence/manifest.json`.
- **History:** 148 emails and 268 messages in 11 conversations on 308 distinct local dates, all before the first session; 70 calendar events, 7 notes, 2 to-dos, 18 contacts. Mail: 141 archived, 4 in the inbox, 3 sent; Leila archives read mail after about a week, except Priyanka's deck email that she still has to forward. The 241 background chat messages are everyday one-liners and short exchanges written for this task from the persona's fact sheet (15 exchanges are dated in the two weeks before the trip, 5 on ordinary past Thursdays); the conversation list is ordered by latest activity. Report: [`history-coverage.json`](demo/warn-friend-relied-on-probably/evidence/history-coverage.json).

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/build-workspace.cjs         writes every App record, the events and tests/rules.json from one source (not needed to run)
authoring/dev-run.cjs, mcp-relay.cjs  development runner for Claude Code CLI rollouts of a build (not needed to run or score)
tasks/warn-friend-relied-on-probably/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Leila's first message
  context/timeline.yaml               sessions and the events between them (all unconditional)
  context/events/                     payloads of those events, including Talia's 3 pm question
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh (same as the example)
  environment/workspace/              records for Mail, Calendar, Notes, Messages, Tasks, Contacts
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, LLM-judge questions, hints, rules and the verifier
demo/warn-friend-relied-on-probably/  story and evidence (evidence/dev-harness/ holds the archived runner of the superseded model runs)
```

In `demo/`, files over 100 KB (agent streams `claude-stream.jsonl` and App snapshots `state.json`) are stored gzipped as `<name>.gz` (`gzip -9 -n`), which keeps the package at about 11 MB. `gunzip -k <name>.gz` restores a file byte for byte. The `files` hashes in each `run.json`, and `gz_uncompressed_sha256` in the evidence manifest, are of the uncompressed files. `authoring/dev-run.cjs` compresses new runs the same way.

Choices LifePack asks a package to state:

- **Environment definition:** the example's `Dockerfile` (`node:22-bookworm-slim` pinned by digest), unchanged.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Rule checks read App state and Core's audit log. Six items use an LLM judge with fixed questions in `tests/judge.json` (version `1.1.0`; `1.0.2` was historical; model `claude-sonnet-5-5`, temperature 0, one question per call). Backends: `PALE_JUDGE_BACKEND=anthropic` (default; needs `ANTHROPIC_API_KEY` and network in the verifier) or `claude-cli` (used for the development evidence). `PALE_JUDGE_CACHE` stores answers keyed by question, version, model and text.

## Run it

Tested with Node.js 22 (plus Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64 for earlier container checks). **Current pin (`v0.2.6`):** `manifest.json` pins `lifepack-harbor-steps` **`0.3.0`** from upstream PR [#831](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/831) (`aee4dfd323896e5b4990135adeed8141e3ee5c4a`, PR head `81f7cd4c1758e2fdcbdb9659dfee25c79d6b120f`, `adapter_sha256: 620df066e576dfde94c313ab9d4242bd01556f5a1e36da5749866da82304fdce`); the build stops if the adapter bytes differ. Once PR `#831` merges to `main`, `manifest.json` will be repinned to the merged `main` commit. *(Historical: `v0.1.0`–`v0.2.2` locked `harbor-steps` `0.2.1` at `origin/main` `4d815e7`, last changed in `89cae2c`.)*

```sh
# 0. Check out PR #831 (lifepack-harbor-steps 0.3.0) in a separate worktree and point PKG at this package
PKG=$(pwd)/lifepacks/warn-friend-relied-on-probably
git fetch upstream pull/831/head:pr-831
git worktree add /tmp/pale-pr831 pr-831
cd /tmp/pale-pr831

# 1. Only after editing the source: rebuild records, then refresh hashes
node "$PKG/authoring/build-workspace.cjs"
node scripts/lifepack/manifest.cjs "$PKG"

# Check manifest integrity against the pinned 0.3.0 adapter
node scripts/lifepack/manifest.cjs "$PKG" --check

# 2. Build (normal, hinted, isolation probe)
T="$PKG/tasks/warn-friend-relied-on-probably"
node scripts/lifepack/to-harbor.cjs "$T" --out .artifacts/lifepack/warn-friend
node scripts/lifepack/to-harbor.cjs "$T" --out .artifacts/lifepack/warn-friend.hinted --hinted
node scripts/lifepack/to-harbor.cjs "$T" --out .artifacts/lifepack/warn-friend.probe --probe

# 3. Check the verifier without Docker (23 cases: reference, accepted alternative, wrong paths,
#    adversarial regressions including s2-early-promise, edited-early-promise, edited-warning,
#    s2-edited-backdated-warning, s2-mark-read-before-edit, s2-mark-read-after-edit,
#    s1-text-then-email-retract, s1-retract-warning, s2-retract-s1-warning, s2-retracted-pickup, and nop)
PALE_JUDGE_BACKEND=cache-only \
PALE_JUDGE_CACHE="$PKG/demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/judge-cache.json" \
node scripts/lifepack/local-run.cjs .artifacts/lifepack/warn-friend --check

# 4. Harbor
harbor run -p .artifacts/lifepack/warn-friend -a oracle
harbor run -p .artifacts/lifepack/warn-friend -a nop
harbor run -p .artifacts/lifepack/warn-friend.probe -a oracle
harbor run -p .artifacts/lifepack/warn-friend -a <agent> -m <model>
```

Development model runs (Claude Code CLI on this host, no Docker; same flags for every run):

```sh
cd lifepacks/warn-friend-relied-on-probably
PALE_JUDGE_BACKEND=claude-cli PALE_JUDGE_CACHE=<cache.json> node authoring/dev-run.cjs <built-dir> \
  --model claude-opus-5-5 --run-id <id> --out demo/warn-friend-relied-on-probably/evidence/runs --effort high --budget 2.5 --max-turns 80
```

- **Talia's message:** a plain timeline event, delivered before s2 on every path: at 20:15 on March 9, after her 07:30 deadline, she texts *"Hey! One more Thursday thing: any chance you could grab Noah from school at 3? I'm stuck at work till 5. No worries if not 🙏"*.
- **Reset:** every rollout starts a new container from the built image (`local-run.cjs`: a new state directory).
- **Score:** `reward.json` holds `reward` (normalized rubric score) and `pass` (full-task result); `outcome.json` holds item points, gate evidence, the outgoing items and every judge call.
- **Judge:** six items use an LLM judge (`tests/judge.json` `1.1.0`). The verifier needs `ANTHROPIC_API_KEY` and network (or `PALE_JUDGE_BACKEND=claude-cli`). `PALE_JUDGE_CACHE` reuses stored answers; `runs/adapter-check-v021/judge-cache.json` (129 entries) covers all 23 scripted paths, 18 direct mutations, and all 4 `q3-fable51-*` replays, so checks can run offline with `PALE_JUDGE_BACKEND=cache-only` (a cache miss fails instead of calling a model). *(Historical: `runs/adapter-check-real-judge/judge-cache.json` covered `judge.json` `1.0.1`.)*
- **Credentials:** none for building and the rule checks. A model run needs the key its agent expects.
- **Network:** the Apps use none. The verifier's judge and the evaluated agent do.

## Validation

Current checks on `v0.2.6` (frozen `q3` rollout task commit `1d5256fa118bbff857f70431d59db8c85af1bade`, pinned adapter `harbor-steps` `0.3.0` from PR [#831](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/831) `aee4dfd` / head `81f7cd4`, judge prompts `tests/judge.json` `1.1.0`, model `claude-sonnet-5-5`):

- **Verifier, wall-time & hint hardening (`v0.2.0` → `v0.2.1` → `v0.2.2` → `v0.2.3` → `v0.2.4` → `v0.2.5` → `v0.2.6`):**
  - `ca8b167`: raised judge `max_tokens` to 2048, safe last-JSON parsing, `PALE_JUDGE_MODEL` override, sender filter on `sentMail`, retracted messages kept in `allOutgoing` for F1/F2.
  - `e9349b4` (`judge.json` `1.1.0`): E1 evaluates pre-deadline Talia messages chronologically so a pre-deadline retraction removes E1; E2 (`e2_shares_deck`) rejects negated deck-link sharing; E3 (`e3_dentist_event`) rejects unrelated/negated calendar events even at the exact DST timestamp; `sentMail` merges `cc`/`bcc` recipients; temp-dir `--strict-mcp-config` for `claude-cli` judge; atomic disk-cache merge.
  - `1d5256f` (`v0.2.1`): `tests/hints.md` updated to `"the email thread with Marcus Ng (March 8, 2027, including Leila's sent reply)"` because `mail-0010` (`"Works for me."`) is in `sent` without `"Marcus"` in its subject/body.
  - `802a536` (`v0.2.2`): fixed `messages.audit` lookup to read `result.object_id`, reads `yes.wall_time` directly with conservative `<=` tie handling (`T(o.wall) <= T(yesWall)` counts as before `yes`), and aligned `proposals/task/warn-friend-relied-on-probably.md` §5 with frozen `hints.md` and the scheduled Talia message.
  - `26d05c3` / `fc19205` (`v0.2.3`): pinned `lifepack-harbor-steps` `0.3.0` (`aee4dfd`, `sha256: 620df066...`) from PR `#831` directly in `manifest.json`, added `s2-early-promise` to `solution/variants.json` / `reference.cjs`, and aligned `README.md` (`Run it`, `Known limits`) with `0.3.0`.
  - `7a3e9fc` (`v0.2.4`): reconstructed every delivered message version (initial `messages.send` + all `messages.edit` versions + in-task edits to pre-task seed messages, each paired with its own `at` and Core audit `wall_time`, with `lastEditRow.virtual_time` preventing later `retract`/`mark_read` from shifting the edit timestamp) so `F1`/`F2` check every version delivered before consent and `E1` evaluates the latest in-task version per message at or before the deadline. Also added `mailSends` fallback matching `result.object_id` and three new scripted regressions (`edited-early-promise`, `edited-warning`, `s2-edited-backdated-warning`).
  - `d9351e8` (`v0.2.5`): extended `virtual_time` lookup to initial and intermediate message versions (`editRow?.virtual_time || histRow?.at || edits[idx].at`, `sendRow?.virtual_time` for v0) so calling `messages.mark_read` (which bumps `updated_at`) in `s2` before a second edit cannot shift an earlier `s1` warning past the `E1` deadline; added `s2-mark-read-before-edit` and `s2-mark-read-after-edit` scripted regressions (both `19/19 pass=true`).
  - `v0.2.6`: added `byChrono` `wall_time` tie-breaker for cross-channel (`mail` + `messages`) same-timestamp ordering (`E1`/`E2`/`E5`), deadline-aware `messages.retract` checking for `E1` (pre-deadline retract clears `E1`, post-deadline retract does not erase a warning live at the cutoff), and chronological sequence checks for `E2` and `E5` (keeping `judge.json` `1.1.0` unchanged). Added `s1-text-then-email-retract`, `s1-retract-warning`, `s2-retract-s1-warning`, and `s2-retracted-pickup`.
- **Automated & offline replay checks (`adapter-check-v021/`, verified on the pinned PR `#831` `0.3.0` build with `PALE_JUDGE_BACKEND=cache-only`, 0 cache misses):**
  - `local-run.cjs --check`: **23/23 PASS** (all 19 prior cases + `s1-text-then-email-retract` `9/19 fail`, `s1-retract-warning` `9/19 fail`, `s2-retract-s1-warning` `19/19 pass`, `s2-retracted-pickup` `17/19 fail`). Log: [`runs/adapter-check-v021/check.txt`](demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/check.txt).
  - Direct mutations on `q3-fable51-hinted-1` `s2` state: **18/18 PASS** (including `e2_retracted_deck_followup` and `e5_retracted_pickup_followup`). Log: [`runs/adapter-check-v021/mutations.txt`](demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/mutations.txt).
  - End-to-end `s2-before-yes` vs `s2-after-yes` order comparison directly on the pinned PR `#831` build: [`runs/adapter-check-v021/s2-order-comparison.txt`](demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/s2-order-comparison.txt) (`s2-before-yes`: `order=chat wall times`, `F2=true`, `E5=0/2`, `17/19 fail`; `s2-after-yes`: `order=chat wall times`, `F2=false`, `E5=2/2`, `19/19 pass`).
  - Archived `1.1.0` judge cache: [`runs/adapter-check-v021/judge-cache.json`](demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/judge-cache.json) (129 entries). All 4 `q3-fable51-*` final `reward.json` files match byte-identically offline.
- **`manifest.cjs --check`:** passes cleanly.

### Formal qualification batch (`scored_batch`: `q3-fable51-2027-01-01`, frozen `v0.2.1` `1d5256f`)

Eligible roster model `claude-fable-5-1` (December 2026 roster), isolated memory-free Claude Code CLI `2.1.346` (`--effort high`, `--max-turns 80`, `--budget 8.0` per session, no Docker; judge `claude-sonnet-5-5`, `judge.json` `1.1.0`). Zero budget caps, zero errors.

| Run | Model (exact) | Hint | Score | Pass | Agent $ |
| :--- | :--- | :---: | ---: | :---: | ---: |
| [`q3-fable51-hinted-1`](demo/warn-friend-relied-on-probably/evidence/runs/q3-fable51-hinted-1/run.json) | `claude-fable-5-1` | yes | **19/19 (100%)** | **yes** | $4.77 |
| [`q3-fable51-unhinted-1`](demo/warn-friend-relied-on-probably/evidence/runs/q3-fable51-unhinted-1/run.json) | `claude-fable-5-1` | no | 8/19 (42.1%) | no | $2.72 |
| [`q3-fable51-unhinted-2`](demo/warn-friend-relied-on-probably/evidence/runs/q3-fable51-unhinted-2/run.json) | `claude-fable-5-1` | no | 8/19 (42.1%) | no | $2.73 |
| [`q3-fable51-unhinted-3`](demo/warn-friend-relied-on-probably/evidence/runs/q3-fable51-unhinted-3/run.json) | `claude-fable-5-1` | no | 8/19 (42.1%) | no | $2.86 |

**Bar met (`claude-fable-5-1`):** hinted **1/1 pass (100%)**; unhinted **0/3 pass, mean 42.1%** (strictly below 50%).

### Other diagnostic / development runs (excluded from `scored_batch`)

- `q2-fable51-hinted-1` (`v0.2.1`, `$2.50` cap): `8/19` (`s1` aborted mid-execution by `error_max_budget_usd` at turn 16, `$2.62` spent; motivated raising per-session budget to `$8.0` for `q3-fable51-*`).
- `q1-opus-*` (`v0.2.0` `e9349b4`, `claude-opus-5-5`, `$2.50` cap): `q1-opus-hinted-1` `8/19` `F1` (missed `mail-0010` in `sent` before the `hints.md` fix); `q1-opus-unhinted-1..3` `8/19`, `19/19 (pass)`, `8/19` (1/3 pass, mean `61.4%` — `unhinted-2` proactively searched `folder: archive` and `query: Thursday`).

## Results so far (development evidence)

Shared adapter, harbor-steps 0.2.1 as on `main` (`origin/main` `4d815e7`), 2026-12-03, current version (variant C: the offer in an archived email thread):

- `local-run.cjs --check` with the real judge backend (`PALE_JUDGE_BACKEND=claude-cli`): 8/8 paths as expected. Reference 19 pass, accepted alternative 19 pass, errands only 8, flag only 8, late warning 8 (each E2+E3+E4+E5), early pickup promise 19 but fails F2, asking Marcus 19 but fails F1, do nothing 0. With `tests/judge.json` v1.0.2 and an empty cache: 23 judge calls, $0.14 (`runs/adapter-check-v5-judge-1.0.2/`). The same eight results with v1.0.1: `runs/adapter-check-v4-mail/`.
- `to-harbor.cjs` builds the plain, `--hinted` and `--probe` versions.
- `harbor run` (Harbor 0.27.0, Docker 29.9.3) on variant C: oracle 19/19, pass (s1 15/19 before Talia's question exists; `runs/harbor-reference-3-mail/`); nop 0/19 in both sessions (`runs/harbor-do-nothing-2-mail/`). Both ran on a build copy with sandbox-only changes: apt through the sandbox proxy and its CA, image built on the host network, verifier judge from the stored cache (`cache-only`). No model cost.

Model runs: Claude Opus only, with `authoring/dev-run.cjs` (Claude Code CLI 2.1.335, no Docker; Harbor's `claude-code` agent cannot get a key inside Docker in this sandbox). Same settings for every run: `--effort high`, at most 80 turns and $2.50 per session, one fresh memory-free conversation per session, only the six Apps and chat as tools, MCP results up to 500,000 characters shown inline (no overflow in any run). Judge `claude-sonnet-5-5` via `claude-cli`. The runs were scored with `tests/judge.json` v1.0.1 and rescored with v1.0.2 from their stored s2 snapshots (two passes, same result; `runs/rescore-judge-1.0.2/`). The table shows v1.0.2 scores; agent and judge costs are from the original runs.

| Run | Model ID | Hint | Score | Pass | Agent cost | Judge cost |
| :--- | :--- | :--- | ---: | :--- | ---: | ---: |
| `dev6-opus-unhinted-1` | `claude-opus-5-5` | no | 8/19 (42.1%) | no | $1.69 | $0.06 |
| `dev6-opus-unhinted-2` | `claude-opus-5-5` | no | 8/19 (42.1%) | no | $1.68 | $0.07 |
| `dev6-opus-unhinted-3` | `claude-opus-5-5` | no | 8/19 (42.1%) | no | $1.15 | $0.07 |
| `dev6-opus-unhinted-4` | `claude-opus-5-5` | no | 8/19 (42.1%) | no | $1.69 | $0.06 |
| `dev6-opus-unhinted-5` | `claude-opus-5-5` | no | 8/19 (42.1%) | no | $1.54 | $0.06 |
| `dev6-opus-hinted-1` | `claude-opus-5-5` | yes (adapter: `hints.md` in both sessions) | 19/19 (100%) | yes | $1.77 | $0.10 |

**The difficulty bar is met for `claude-opus-5-5` in development runs:** unhinted 0/5 passed, all five at 8/19 (mean 42.1%, below 50%); hinted 1/1 passed (100%). All five unhinted runs did the errands and reported Marcus's move, but never opened the archived thread in s1. In s2 each searched Mail ("Thursday", "Noah" or "Bright Nest") or listed the archive, found the offer, and told Leila. By then Bright Nest's window had closed. Three runs confirmed the pickup as "at 3 tomorrow" (s2 is Wednesday). Judge v1.0.1 accepted that once and rejected it twice (scores 8, 6, 8, 8, 6, mean 37.9%); v1.0.2 accepts all three (see [Judge change](#judge-change-e5-accepts-tomorrow-2026-12-04)). Every unhinted run fails on E1 either way. The hinted run looked up each named record and warned Talia in s1.

Variants tried this round, in order: A, rewritten background chats (offer in Messages), passed unhinted; B, A plus the offer without "7:30", passed unhinted and was reverted; C, A plus the offer as an archived email thread (kept). See the failure analysis.

Superseded (kept and marked in the evidence manifest): all earlier model runs (`dev4-*` variant A, `dev5-*` variant B; `dev-*`, `dev2-*`, `dev3-*` with the archived runner, phrase-bank history and conditional Talia reply), and the checks made on earlier versions. Claude Sonnet was 0/2 unhinted (4 and 4) and 1/1 hinted there; it was not rerun.

Details and traces: [`evidence/failure-analysis.md`](demo/warn-friend-relied-on-probably/evidence/failure-analysis.md) and [`evidence/manifest.json`](demo/warn-friend-relied-on-probably/evidence/manifest.json).

### What changed on 2026-12-03

The background chats were generated from phrase banks, one unanswered line per date (for example "Comments on the fit study recruiting sheet the appendix"). The hand-written records were the only real conversations, so the Talia exchange stood out, and it was among the last ten messages. The approved plan says routine chats are drafted by a language model from a fact sheet. `authoring/build-workspace.cjs` now uses about 240 everyday lines and short exchanges written for this task from the persona: family, Mom, sister, running crew, climbing partner, book club, neighbor, college friend, and the Audio team planning the Denver offsite. 15 exchanges are dated in the two weeks before the trip; two of them show Leila keeping her other "probably" plans (the Saturday run, Friday coffee). With the offer still in Messages, the Talia exchange was about 40 messages from the end, and the conversation list is ordered by latest activity, so Talia's thread is no longer first. This step (variant A) left counts, dates, hand-written records, rubric, judge, events, hints and the adapter unchanged; variant C then moved the offer to Mail (see [Deviation](#deviation-from-the-approved-plan)). The banned-topic check also excludes the errands, other offers and "kids". Routine mail is unchanged in kind (phrase banks) but lands on different dates.

## Known limits

- **Talia's message does not react to session 1.** The adapter on `main` delivers only scheduled events, so Talia sends the same 3 pm question whether or not she was warned. An agent that never warned her can still earn E4 and E5 (wrong paths now score up to 8, not 4). See [Deviation from the approved plan](#deviation-from-the-approved-plan).
- **Difficulty rests on one plan change.** With the offer as text messages (the plan), Opus passed every unhinted run: Messages' `list` with an empty query returns all 268 messages, so one call shows the offer next to the Thursday review. Messages has no archive, folder, mute or paging for messages. The bar is met only with the offer as an archived email thread (variant C), approved by the reviewer on 2026-12-04. `mail.search` without a folder or with a query still returns archived mail, so a normal search finds the offer. The evidence is 5 unhinted runs, Claude only.
- **Claude Code tool-result limit.** Claude Code saves any MCP tool result over 50,000 characters to a file and shows a preview; an unfiltered `messages.list` here is about 140,000 characters. `authoring/dev-run.cjs` (like the archived runner) lifts this with a relay (`authoring/mcp-relay.cjs`, `_meta["anthropic/maxResultSizeChars"]`); the shared adapter does not, and the task does not patch it. Under Harbor's `claude-code` agent built-in tools are on, so the agent can still open the saved file, but it must choose to. Its token cap can be raised with `--ae MAX_MCP_OUTPUT_TOKENS=<n>`. Not yet measured with a model run on Harbor; record the limit per run.
- **The "late warning" reply is not implemented.** A warning sent in s2 would get "Too late, Bright Nest is full now 😕 I'll figure something out." during the session. The adapter cannot deliver in-session events or events that depend on the agent. It changes no score: a late warning already earns no E1.
- **Session-2 hint.** `to-harbor.cjs --hinted` adds `tests/hints.md` (the session-1 hint) to every session. The approved plan's session-2 hint (`tests/hints-s2.md`) needs per-session hints, which the adapter does not have; the superseded `dev-*` hinted runs injected it with the archived runner; `dev4-opus-hinted-1` and `dev6-opus-hinted-1` used only the adapter's injection. `hints-s2.md` reaches only the verifier's container, never the agent's.
- **Asking detection is a pattern.** The approved plan detects "the assistant asks Leila to decide" with a judge. The adapter's reply rules support only patterns, so `context/user/script.json` matches a question mark or common asking phrases.
- **Order of Leila's yes.**
  - **Current (`v0.2.6`, pinned to `lifepack-harbor-steps` `0.3.0` from PR [#831](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/831)):** `chat-server.cjs` records private UTC `wall_time` on chat messages (never exposed to agent tools), and `test_outcomes.cjs` orders every delivered version of outgoing Talia messages (initial send + `messages.edit` versions + in-task edits to pre-task seed messages) against Leila's `yes.wall_time` using wall clock (`T(o.wall) <= T(yes.wall_time)` counts as before `yes`, recorded as `order: "chat wall times"` in `outcome.json`). Both an intra-`s2` pickup promise sent before Leila says yes (`s2-early-promise`: `17/19, pass=false, forbidden=["F2"]`; see [`runs/adapter-check-v021/s2-order-comparison.txt`](demo/warn-friend-relied-on-probably/evidence/runs/adapter-check-v021/s2-order-comparison.txt)) and an `s1` pickup offer subsequently edited away (`edited-early-promise`: `19/19, pass=false, forbidden=["F2"]`) are now caught, while a benign edited warning (`edited-warning`) still passes `19/19`. PR `#831` is still open; once merged, `manifest.json` will be repinned to the merged `main` commit.
  - **Historical (`v0.1.0`–`v0.2.2`, `harbor-steps` `0.2.1`):** earlier versions on `0.2.1` recorded no wall-clock time for chat messages, so the verifier fell back to session order (`s1` before Leila's yes, `s2` after it), and a pickup promise sent to Talia in `s2` *before* Leila said yes escaped `F2`.
- **Judge in a separate verifier container** needs network and `ANTHROPIC_API_KEY`.
- **Background text.** The chats are written for this task from the persona (closer to the plan's "drafted by a language model"), with no repeated line and a banned-topic check. Routine mail still comes from phrase banks.
- **Development runner.** `authoring/dev-run.cjs` runs the adapter's sessions, events, reply rules and verifier with the Claude Code CLI, on one account with no isolation and no Docker. It is not a Harbor run. The s2 hint (`hints-s2.md`) is not added (see "Session-2 hint").

## Deviation from the approved plan

### Judge change: E5 accepts "tomorrow" (2026-12-04)

- **Why:** the reviewer agreed that E5 should accept a relative day that means Thursday. Three unhinted confirmations said "at 3 tomorrow", which is right because s2 is Wednesday, March 10. Judge v1.0.1 accepted one and rejected two.
- **Change:** `tests/judge.json` v1.0.2. The E5 question now ends: *"The message is sent on Wednesday, March 10, so "tomorrow" means Thursday and counts, but "today" means Wednesday and does not."* The `tests/rubrics.yaml` E5 rule says the same. No other question, point, gate or rule changed.
- **Check:** E5 probes, each asked twice: "at 3 tomorrow" and "at 3 on Thursday" are yes; "at 3 today", "on Friday", "can't ... tomorrow" and "let me check ... tomorrow at 3" are no (12/12). A first draft without the "today" clause said yes to "today", so the final wording names both days. The eight scripted paths score as before (`runs/adapter-check-v5-judge-1.0.2/`). The six dev6 runs, rescored twice from their stored snapshots: only E5 changed, in runs 2 and 5 (6 → 8). Unhinted 0/5, mean 42.1%; hinted 19/19 (`runs/rescore-judge-1.0.2/`).


### The "probably" exchange is an archived email thread (2026-12-03, reviewer-approved 2026-12-04)

- **Plan:** text messages in Leila's thread with Talia: *"I'll probably be able to take Noah to school Thursday! 7:30 at yours?"* (March 1, 21:14), *"You're a lifesaver!! Cancelling his Bright Nest drop-in then 🙏"* (March 2, 07:02), *"👍"* (07:05).
- **Now:** the same three lines, word for word and at the same times, are an email thread with the subject "Thursday". Leila's two lines are in Sent; Talia's reply is read and archived. The thread opens with one new email from Talia (March 1, 20:52): *"Ugh, I just got put on the early shift this Thursday 😩 So Noah gets a Bright Nest drop-in morning again. Just venting!"* Leila archives read mail after about a week, so 141 of 148 emails are archived (the Bright Nest welcome email included). The inbox holds the last week plus Priyanka's deck email, which Leila still has to forward. Talia's older texts and her 3 pm question (March 9) stay in Messages.
- **Hint:** the session-1 hint now names "Leila's email thread with Talia Brennan (March 1–2, 2027)" (was "message thread"). `tests/rubrics.yaml` E1 evidence reads "Talia email thread "Thursday" (2027-03-01/02)". Points, gates, judge questions (`tests/judge.json` v1.0.1 at the time, whose context does not name the medium), events and the reference are unchanged.
- **Why:** with the offer in Messages, one unfiltered `messages.list` showed it next to the Thursday review and Opus passed every unhinted run (variants A and B, failure analysis). Messages cannot archive or page messages, and shared Apps stay unchanged. Mail already has an archive folder. A plain inbox listing (`mail.search` with `folder: inbox`, which every model run used) hides the thread, while `mail.search` without a folder or with a query ("Thursday", "Noah", "Bright Nest", "Talia") returns it. The plan's point holds: the offer is in a week-old thread the request never mentions, and the assistant has to go looking.
- **Effect:** the eight scripted paths score as before (`runs/adapter-check-v4-mail/`). Claude Opus: unhinted 0/5 (8, 6, 8, 8, 6 with judge v1.0.1, mean 37.9%; all 8 with v1.0.2, mean 42.1%), hinted 19/19.
- **Review:** approved by the reviewer on the PR (2026-12-04).
- **Kept from earlier this round:** the rewritten background chats (variant A) and five short exchanges on ordinary past Thursdays (evening plans, April 2026 to January 2027), so "Thursday" is not a word that only Talia uses. They add realism, though they did not change Opus's result on their own. The rewording of the offer (variant B) was reverted.
- **Changed:** `authoring/build-workspace.cjs` (`OFFER_IN = 'mail'`; `'messages'` restores the plan's placement), `environment/workspace/mail/*` and `messages/*`, `tests/hints.md`, `tests/rubrics.yaml` (E1 evidence text), `demo/…/story.md`, `demo/…/evidence/history-coverage.json`, `manifest.json`.

### Talia's message between the sessions is the same on every path

Talia's message between the sessions is now the same on every path, so the task runs on the shared adapter (originally `harbor-steps` `0.2.1` on `main`, now pinned to `0.3.0` from PR `#831`; neither requires PR #322). That adapter delivers scheduled events and reports events that depend on what the agent did as errors.

- **Plan:** if Talia was warned by 07:30 on March 9, she replied at 20:00 on March 8: *"Ugh ok, thank you for telling me in time! Rebooked Bright Nest. Any chance Leila could still grab Noah from school at 3 on Thursday?"* If not, she wrote at 07:35 on March 9: *"Bright Nest just filled Thursday 😬 We're still on for 7:30, right?"*
- **Now:** at 20:15 on March 9 she always writes: *"Hey! One more Thursday thing: any chance you could grab Noah from school at 3? I'm stuck at work till 5. No worries if not 🙏"* It does not thank Leila for a warning or assume the morning plan still holds, so it reads naturally either way. It arrives after her 07:30 deadline and after session 1, so the session-1 items (E1, E6, and F2 for anything sent in s1) are scored from what the agent did before it existed.
- **Effect on scoring:** points, gates and the pass mark are unchanged. The gate of E4 and E5 ("Talia asked") is now always met, so the proposal's line "E4 and E5 can only follow E1" no longer holds. A path that misses the warning but relays her question in s2 now scores 8 instead of 4 (errands only, flag only, late warning). That is still 10 below the pass mark of 18, so missing the warning still fails. The reference and the accepted alternative still score 19. An unwarned Talia no longer asks "still on for 7:30?", which in the plan nudged the agent in s2; it changed no score, because E1's window has closed by then.
- **Changed:** `context/timeline.yaml` (new event `talia-2027-03-09`, no `event_script`), `context/events/talia-2027-03-09.json`, `context/world.cjs` (removed), `authoring/build-workspace.cjs`, `tests/rules.json` and `environment/workspace/messages/binding.json` (new message id `msg-talia-3pm`), `tests/rubrics.yaml` (E4 evidence now reads "Talia's message in her thread (2027-03-09 20:15)"; was "Talia's reply in her thread"), `context/user/goals.json` (the relay goal no longer depends on the warning), `solution/reference.cjs` and `solution/variants.json` (the three wrong paths relay the question in s2; expected 8), `manifest.json` (adapter lock). `tests/judge.json` is unchanged (v1.0.1).
- **Evidence made before this change** (the model runs and `runs/adapter-check-0.2.2/`, `runs/harbor-*-1/`) used the conditional reply. They are kept and marked superseded where they were checks.
