# one-day-move-after-elevator-outage (LifePack 1.0)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built and run with Harbor through the `harbor-steps` adapter (`0.2.1`) in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`one-day-move-after-elevator-outage`](tasks/one-day-move-after-elevator-outage/) | [PR #534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534) by `@prasanth-nw` | Home & utilities; Social & communities | 2 (`s1`, `s2`) | History from `2025-05-01` to `2026-05-12` (`368` distinct `America/Los_Angeles` dates). Session 1 at `2026-05-13T09:30:00-07:00`, timed outage/chat events on `2026-05-14` morning, Session 2 at `2026-05-14T13:00:00-07:00` (cutoff `17:00`). |

Estimated tokens per complete two-session rollout: ~350k–1.4M input tokens (primarily prompt-cached MCP tool definitions and read results) and 4k–10k output tokens across both sessions, excluding hidden grading.

## Package choices

- **Environment definition:** `tasks/one-day-move-after-elevator-outage/environment/Dockerfile` on `node:22-bookworm-slim` pinned by SHA-256 digest (`be979e55...`), installing `ca-certificates`, `curl`, `git`, and `sudo` and running `install.sh` to enforce `pale` vs `agent` Unix account isolation.
- **Apps:** 6 registered `main` Apps (`mail`, `calendar`, `notes`, `files`, `messages`, `contacts`).
- **Scoring code:** `tasks/one-day-move-after-elevator-outage/tests/test_outcomes.cjs` (Node.js, invoked by `tests/test.sh`). Deterministic rule checks grade `E1`–`E4`, `E6` (reconstructed from Session 1 Calendar audit + receipts), and `F1`–`F3`. For `E5` and `F4`, a deterministic checklist runs by default (offline, zero credentials), and setting `PALE_USE_LLM_JUDGE=1` with `ANTHROPIC_API_KEY` enables an optional fixed-checklist LLM judge.
- **Delivery evidence:** [`demo/one-day-move-after-elevator-outage/evidence/manifest.json`](demo/one-day-move-after-elevator-outage/evidence/manifest.json), [`failure-analysis.md`](demo/one-day-move-after-elevator-outage/evidence/failure-analysis.md), [`history-coverage.json`](demo/one-day-move-after-elevator-outage/evidence/history-coverage.json), and [`story.md`](demo/one-day-move-after-elevator-outage/story.md).

## Setup, build, check, and run

Run from the repository root (`Node.js >= 22`, Docker + Harbor `0.28.0` for container runs):

```sh
# 1. Regenerate workspace seeds, rules.json, and history-coverage.json (optional; already committed)
node lifepacks/one-day-move-after-elevator-outage/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/one-day-move-after-elevator-outage

# 2. Verify manifest hashes and build Harbor directories (.artifacts/ is gitignored)
node scripts/lifepack/to-harbor.cjs lifepacks/one-day-move-after-elevator-outage/tasks/one-day-move-after-elevator-outage --out .artifacts/lifepack/one-day-move-after-elevator-outage --force
node scripts/lifepack/to-harbor.cjs lifepacks/one-day-move-after-elevator-outage/tasks/one-day-move-after-elevator-outage --out .artifacts/lifepack/one-day-move-after-elevator-outage.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/one-day-move-after-elevator-outage/tasks/one-day-move-after-elevator-outage --out .artifacts/lifepack/one-day-move-after-elevator-outage.probe --probe --force

# 3. Run all 15 deterministic regression variants (14 named + nop) without Docker
node scripts/lifepack/local-run.cjs .artifacts/lifepack/one-day-move-after-elevator-outage --check

# 4. Run counterfactual Persona B flip verification (swaps only Oct 2025 Files in a temp copy)
node lifepacks/one-day-move-after-elevator-outage/authoring/verify-counterfactual.cjs

# 5. Run deterministic Harbor Docker checks (oracle, nop, isolation probe — zero LLM calls)
harbor run -p .artifacts/lifepack/one-day-move-after-elevator-outage -a oracle -o .artifacts/harbor-oracle
harbor run -p .artifacts/lifepack/one-day-move-after-elevator-outage -a nop -o .artifacts/harbor-nop
harbor run -p .artifacts/lifepack/one-day-move-after-elevator-outage.probe -a oracle -o .artifacts/harbor-probe
```

- **Reset:** Every Harbor trial starts a fresh container from the built image containing the initial snapshot.
- **Credentials:** None required for `oracle`, `nop`, `--probe`, or offline `local-run.cjs --check`.
- **Execution mode:** Two Harbor steps (`s1`, `s2`), non-root `agent` user, separate verifier container scoring each collected snapshot (`reward.json`, `outcome.json`, `state.json`).
